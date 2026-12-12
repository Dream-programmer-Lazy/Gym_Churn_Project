"""
FLASK AI API — DỰ BÁO RỜI BỎ THEO THỊ TRƯỜNG (SONG NGỮ VI / EN)
---------------------------------------------------------------
Một mô hình duy nhất: Logistic Regression cân bằng, 7 cột (xem train_model.py):
    Contract_period, Group_visits (0/1), Age, Month_to_end_contract, Lifetime,
    Avg_class_frequency_total, Avg_class_frequency_current_month
Nạp 2 gói mô hình do train_model.py tạo ra:
    vn_model.pkl      (region = "vn")
    global_model.pkl  (region = "global")

Endpoints:
    GET  /health
    GET  /model-info?region=vn&lang=vi     -> khoảng giá trị, gói tập (dựng form)
    GET  /metrics?region=vn                -> Accuracy/Precision/Recall/F1/AUC + bảng so sánh cho báo cáo
    POST /predict                          -> dự báo 1 hội viên
    POST /predict-batch                    -> dự báo nhiều hội viên (CSV, "Chấm điểm ngay"): cả lô vào mô hình 1 lần

Body của /predict:
    { "region": "vn" | "global",           (mặc định "vn")
      "lang": "vi" | "en",                 (mặc định: vn -> vi, global -> en)
      ...7 cột... }                         (cột thừa, ví dụ gender/Phone/fullName, được bỏ qua)
    "model_type" cũ vẫn được nhận nhưng bỏ qua (chỉ còn 1 mô hình).
"""

import hmac
import math
import os
from pathlib import Path

import joblib
import pandas as pd
from flask import Flask, jsonify, request
from flask_cors import CORS

BASE_DIR = Path(__file__).resolve().parent
app = Flask(__name__)
app.json.ensure_ascii = False   # trả tiếng Việt có dấu thay vì \u00ec ...
CORS(app)

# Khóa dùng chung với Node (biến môi trường AI_API_KEY ở cả hai nơi).
# Bỏ trống (chạy local) -> không kiểm tra. Có giá trị -> mọi API trừ /health phải gửi header X-AI-Key đúng khóa,
# để người ngoài biết địa chỉ Flask trên Vercel cũng không gọi được.
AI_API_KEY = os.environ.get('AI_API_KEY', '')


@app.before_request
def require_api_key():
    if not AI_API_KEY or request.path == '/health' or request.method == 'OPTIONS':
        return None
    # So sánh dạng bytes: compare_digest với chuỗi có ký tự ngoài ASCII sẽ báo lỗi (500) thay vì từ chối (401)
    sent = request.headers.get('X-AI-Key', '').encode('utf-8')
    if not hmac.compare_digest(sent, AI_API_KEY.encode('utf-8')):
        return jsonify({'error': 'Thiếu hoặc sai khóa truy cập dịch vụ đánh giá.'}), 401
    return None

MODEL_FILES = {'vn': 'vn_model.pkl', 'global': 'global_model.pkl'}
REQUIRED_SCHEMA = 'gym-region-model-v3'   # v3: Group_visits thay Avg_additional_charges_total
DEFAULT_REGION = 'vn'
DEFAULT_LANG = {'vn': 'vi', 'global': 'en'}
LANGS = ('vi', 'en')
MODEL_USED = 'Logistic Regression'   # giá trị lưu vào MongoDB (prediction.model_used)
MODEL_TYPE = 'logistic'
MAX_FREQ_PER_WEEK = 7
MAX_BATCH_ROWS = 5000
FREQ_TOTAL = 'Avg_class_frequency_total'
FREQ_CURRENT = 'Avg_class_frequency_current_month'
GROUP = 'Group_visits'   # cột 0/1: có tham gia lớp tập nhóm không
MIN_IMPACT = 0.15   # log-odds: yếu tố ảnh hưởng nhỏ hơn mức này coi là nhiễu, không đưa lên làm "lý do"

# ---------------------------------------------------------------------------
# CÂU CHỮ HAI NGÔN NGỮ
# ---------------------------------------------------------------------------
REGION_LABEL = {'vn': {'vi': 'Việt Nam', 'en': 'Vietnam'}, 'global': {'vi': 'Mỹ', 'en': 'US'}}  # bộ dữ liệu Kaggle gym_churn_us (chuỗi phòng tập Model Fitness)

FIELD_LABEL = {
    'Lifetime':                     {'vi': 'Thời gian đã là hội viên', 'en': 'Months as a member'},
    FREQ_CURRENT:                   {'vi': 'Số buổi tập/tuần trong tháng gần nhất', 'en': 'Visits per week last month'},
    FREQ_TOTAL:                     {'vi': 'Số buổi tập/tuần từ khi đăng ký', 'en': 'Visits per week since joining'},
    'Age':                          {'vi': 'Tuổi', 'en': 'Age'},
    GROUP:                          {'vi': 'Tham gia lớp tập nhóm', 'en': 'Joins group classes'},
    'Month_to_end_contract':        {'vi': 'Số tháng còn lại của hợp đồng', 'en': 'Months left on contract'},
    'Contract_period':              {'vi': 'Thời hạn gói tập', 'en': 'Plan length'},
}

UNIT = {
    'Age':                   {'vi': 'tuổi', 'en': 'years'},
    'Contract_period':       {'vi': 'tháng', 'en': 'months'},
    'Month_to_end_contract': {'vi': 'tháng', 'en': 'months'},
    'Lifetime':              {'vi': 'tháng', 'en': 'months'},
    FREQ_TOTAL:              {'vi': 'buổi/tuần', 'en': 'visits/week'},
    FREQ_CURRENT:            {'vi': 'buổi/tuần', 'en': 'visits/week'},
}

# Tiêu đề lý do theo TRẠNG THÁI của cột (không theo chiều tác động) -> luôn đúng nghĩa
#   'low' (< trung bình thị trường) / 'high' (>= trung bình thị trường)
TITLES = {
    'Age':             {'low': {'vi': 'Trẻ hơn mức trung bình', 'en': 'Younger than average'}, 'high': {'vi': 'Lớn tuổi hơn mức trung bình', 'en': 'Older than average'}},
    'Contract_period': {'low': {'vi': 'Gói tập ngắn hạn', 'en': 'Short-term plan'}, 'high': {'vi': 'Gói tập dài hạn', 'en': 'Long-term plan'}},
    'Month_to_end_contract': {'low': {'vi': 'Hợp đồng sắp hết hạn', 'en': 'Contract ending soon'}, 'high': {'vi': 'Hợp đồng còn dài', 'en': 'Plenty of time left on contract'}},
    'Lifetime':        {'low': {'vi': 'Hội viên còn mới', 'en': 'Fairly new member'}, 'high': {'vi': 'Gắn bó lâu năm', 'en': 'Long-standing member'}},
    GROUP:             {'low': {'vi': 'Không tham gia lớp tập nhóm', 'en': 'Does not join group classes'}, 'high': {'vi': 'Có tham gia lớp tập nhóm', 'en': 'Joins group classes'}},
    'frequency_trend': {
        'down':        {'vi': 'Tần suất tập giảm mạnh', 'en': 'Visits are dropping'},
        'up':          {'vi': 'Tần suất tập tăng', 'en': 'Visits are increasing'},
        'stable_low':  {'vi': 'Tập ít buổi', 'en': 'Visits are infrequent'},
        'stable_high': {'vi': 'Tập đều đặn', 'en': 'Visits regularly'},
    },
}

ACTION_TIPS = {
    'frequency_trend':              {'vi': 'Gọi hỏi thăm và đặt một buổi tập cùng PT để lấy lại nhịp tập.',
                                     'en': 'Call to check in and book a session with a personal trainer.'},
    'Month_to_end_contract':        {'vi': 'Gửi ưu đãi gia hạn trước khi hợp đồng hết hạn.',
                                     'en': 'Send a renewal offer before the contract ends.'},
    'Lifetime':                     {'vi': 'Chăm sóc kỹ hội viên mới trong 3 tháng đầu.',
                                     'en': 'Give extra onboarding support during the first 3 months.'},
    'Contract_period':              {'vi': 'Đề xuất nâng cấp lên gói dài hạn kèm ưu đãi.',
                                     'en': 'Offer an upgrade to a longer plan with a discount.'},
    GROUP:                          {'vi': 'Mời tham gia thử một lớp tập nhóm để có thêm bạn tập.',
                                     'en': 'Invite them to try a group class to meet other members.'},
    'Age':                          {'vi': 'Đề xuất chương trình tập phù hợp với độ tuổi.',
                                     'en': 'Suggest a training programme suited to their age.'},
}

LEVEL_WORD = {'Cao': {'vi': 'cao', 'en': 'high'}, 'Trung bình': {'vi': 'trung bình', 'en': 'medium'}, 'Thấp': {'vi': 'thấp', 'en': 'low'}}

LEVEL_ADVICE = {
    'Cao': {'vi': ('Cần can thiệp ngay', 'Nên liên hệ trực tiếp và gửi ưu đãi gia hạn trong tuần này.'),
            'en': ('Act now', 'Contact the member directly and send a renewal offer this week.')},
    'Trung bình': {'vi': ('Nên theo dõi sát', 'Một tin nhắn cá nhân hóa hoặc lời mời lớp nhóm có thể giúp giữ chân hội viên.'),
                   'en': ('Keep a close eye', 'A personal message or a group class invite can help keep this member.')},
    'Thấp': {'vi': ('Gắn kết ổn định', 'Tiếp tục chăm sóc định kỳ, chưa cần ưu đãi đặc biệt.'),
             'en': ('Stable and engaged', 'Keep up regular contact. No special offer needed yet.')},
}

MSG = {
    'missing':      {'vi': "Thiếu '{label}'.", 'en': "'{label}' is required."},
    'not_number':   {'vi': "'{label}' phải là số (nhận được: {value}).", 'en': "'{label}' must be a number (got: {value})."},
    'invalid':      {'vi': "'{label}' không hợp lệ.", 'en': "'{label}' is not valid."},
    'negative':     {'vi': "'{label}' không được âm.", 'en': "'{label}' cannot be negative."},
    'plan_zero':    {'vi': 'Thời hạn gói tập phải ít nhất 1 tháng.', 'en': 'The plan must be at least 1 month long.'},
    'mte_gt':       {'vi': 'Số tháng còn lại không được lớn hơn thời hạn gói tập.', 'en': 'Months left cannot be longer than the plan.'},
    'freq_max':     {'vi': "'{label}' tối đa {max} buổi/tuần.", 'en': "'{label}' can be at most {max} visits a week."},
    'unseen_plan':  {'vi': 'Gói {value} tháng không phổ biến ở thị trường {region} (thường là gói {allowed} tháng). Nên kiểm tra lại.',
                     'en': 'A {value}-month plan is unusual in {region} (usually {allowed} months). Please double-check.'},
    'out_of_range': {'vi': "{label}: {value} là số liệu bất thường (thường từ {lo} đến {hi}). Nên kiểm tra lại.",
                     'en': "{label}: {value} is unusual (typically {lo} to {hi}). Please double-check."},
    'freq_gap':     {'vi': 'Tần suất tháng gần nhất lệch rất xa tần suất trung bình. Hãy kiểm tra lại số liệu.',
                     'en': 'Last month’s visits are very different from the average. Please double-check the numbers.'},
    'new_member':   {'vi': 'Hội viên mới dưới 1 tháng thường có tần suất trung bình bằng tần suất tháng gần nhất.',
                     'en': 'For members under 1 month, both visit numbers are usually the same.'},
    'avg_detail':   {'vi': '{value}. Trung bình thị trường là {mean}.', 'en': '{value}. Market average is {mean}.'},
    'binary':       {'vi': "'{label}' chỉ nhận 0 (không) hoặc 1 (có).", 'en': "'{label}' must be 0 (no) or 1 (yes)."},
    'group_detail': {'vi': 'Khoảng {pct}% hội viên của thị trường có tham gia lớp nhóm.',
                     'en': 'About {pct}% of members in this market join group classes.'},
    'trend_detail': {'vi': 'Từ {t} xuống {c} buổi/tuần. Trung bình thị trường là {m} buổi.',
                     'en': 'From {t} to {c} visits a week. Market average is {m}.'},
    'trend_up':     {'vi': 'Từ {t} lên {c} buổi/tuần. Trung bình thị trường là {m} buổi.',
                     'en': 'Up from {t} to {c} visits a week. Market average is {m}.'},
    'trend_flat':   {'vi': 'Khoảng {c} buổi/tuần. Trung bình thị trường là {m} buổi.',
                     'en': 'About {c} visits a week. Market average is {m}.'},
    'bad_region':   {'vi': "region không hợp lệ: '{value}'. Chỉ chấp nhận: vn, global.", 'en': "Invalid region '{value}'. Use vn or global."},
    'bad_row':      {'vi': 'Dòng không hợp lệ.', 'en': 'Invalid row.'},
}


def tr(key, lang, **kw):
    return MSG[key][lang].format(**kw)


# ---------------------------------------------------------------------------
# NẠP MÔ HÌNH
# ---------------------------------------------------------------------------
BUNDLES = {}
for region_key, filename in MODEL_FILES.items():
    try:
        bundle = joblib.load(BASE_DIR / filename)
        if bundle.get('schema_version') != REQUIRED_SCHEMA or 'model' not in bundle:
            raise ValueError("file mô hình là bản cũ (13 cột / 2 thuật toán)")
        BUNDLES[region_key] = bundle
        print(f"✅ Đã nạp {filename} ({bundle['label_vi']}, {len(bundle['features'])} cột, "
              f"huấn luyện lúc {bundle['trained_at_utc'][:19]})")
    except Exception as e:  # noqa: BLE001
        print(f"❌ Không nạp được {filename}: {e}\n   -> Chạy 'python train_model.py' trong thư mục flask_ai trước.")


def get_bundle(region):
    region = (region or DEFAULT_REGION).strip().lower()
    if region not in MODEL_FILES:
        raise ValueError(tr('bad_region', 'vi', value=region))
    if region not in BUNDLES:
        raise LookupError(f"Mô hình thị trường '{region}' chưa được nạp. Hãy chạy train_model.py rồi khởi động lại app.py.")
    return region, BUNDLES[region]


def get_lang(lang, region):
    lang = (lang or '').strip().lower()
    return lang if lang in LANGS else DEFAULT_LANG.get(region, 'vi')


# ---------------------------------------------------------------------------
# ĐỊNH DẠNG SỐ THEO NGÔN NGỮ (vi: 2,5 | 500.000đ   en: 2.5 | $120)
# ---------------------------------------------------------------------------
def fmt_num(value, lang, digits=2):
    s = f"{round(float(value), digits):g}"
    if lang == 'vi':
        s = s.replace('.', ',')
    return s


YES_NO = {1: {'vi': 'Có', 'en': 'Yes'}, 0: {'vi': 'Không', 'en': 'No'}}


def fmt_value(field, value, region, lang):
    if field == GROUP:
        return YES_NO[1 if float(value) >= 0.5 else 0][lang]
    unit = UNIT.get(field, {}).get(lang, '')
    if lang == 'en' and float(value) == 1 and unit in ('months', 'years'):
        unit = unit[:-1]                      # 1 month / 1 year (số ít tiếng Anh)
    return f"{fmt_num(value, lang)} {unit}".strip()


def label_of(field, lang):
    return FIELD_LABEL.get(field, {}).get(lang, field)


# ---------------------------------------------------------------------------
# KIỂM TRA DỮ LIỆU
#   errors   -> chặn, không dự báo
#   warnings -> vẫn dự báo, nhưng báo cho người dùng biết độ tin cậy giảm
# Chỉ kiểm tra 7 cột của mô hình; cột thừa trong dữ liệu gửi lên được bỏ qua.
# ---------------------------------------------------------------------------
def validate(raw, region, bundle, lang):
    features = bundle['features']
    profile = bundle['profile']
    values, errors, warnings = {}, [], []

    for f in features:
        label = label_of(f, lang)
        v = raw.get(f)
        if v is None or (isinstance(v, str) and v.strip() == ''):
            errors.append({'field': f, 'message': tr('missing', lang, label=label)})
            continue
        if isinstance(v, bool):
            errors.append({'field': f, 'message': tr('not_number', lang, label=label, value=repr(v))})
            continue
        try:
            num = float(str(v).strip().replace(',', '.')) if isinstance(v, str) else float(v)
        except (TypeError, ValueError):
            errors.append({'field': f, 'message': tr('not_number', lang, label=label, value=repr(v))})
            continue
        if math.isnan(num) or math.isinf(num):
            errors.append({'field': f, 'message': tr('invalid', lang, label=label)})
            continue
        if num < 0:
            errors.append({'field': f, 'message': tr('negative', lang, label=label)})
            continue
        if f in bundle.get('binary_features', []) and num not in (0, 1):
            errors.append({'field': f, 'message': tr('binary', lang, label=label)})
            continue
        values[f] = num

    if errors:
        return values, errors, warnings

    if values['Contract_period'] < 1:
        errors.append({'field': 'Contract_period', 'message': tr('plan_zero', lang)})
    if values['Month_to_end_contract'] > values['Contract_period']:
        errors.append({'field': 'Month_to_end_contract', 'message': tr('mte_gt', lang)})
    for f in (FREQ_TOTAL, FREQ_CURRENT):
        if values[f] > MAX_FREQ_PER_WEEK:
            errors.append({'field': f, 'message': tr('freq_max', lang, label=label_of(f, lang), max=MAX_FREQ_PER_WEEK)})
    if errors:
        return values, errors, warnings

    contract = values['Contract_period']
    if not float(contract).is_integer() or int(contract) not in bundle['contract_values']:
        allowed = ', '.join(str(c) for c in bundle['contract_values'])
        warnings.append({'field': 'Contract_period', 'code': 'unseen_category',
                         'message': tr('unseen_plan', lang, region=REGION_LABEL[region][lang],
                                       value=fmt_num(contract, lang), allowed=allowed)})

    for f in features:
        if f == 'Contract_period' or f in bundle.get('binary_features', []):
            continue
        lo, hi = profile[f]['min'], profile[f]['max']
        if values[f] < lo or values[f] > hi:
            warnings.append({'field': f, 'code': 'out_of_range',
                             'message': tr('out_of_range', lang, label=label_of(f, lang),
                                           value=fmt_value(f, values[f], region, lang),
                                           lo=fmt_value(f, lo, region, lang), hi=fmt_value(f, hi, region, lang))})

    if abs(values[FREQ_CURRENT] - values[FREQ_TOTAL]) >= 2.5:
        warnings.append({'field': FREQ_CURRENT, 'code': 'inconsistent', 'message': tr('freq_gap', lang)})
    if values['Lifetime'] < 1 and abs(values[FREQ_TOTAL] - values[FREQ_CURRENT]) > 0.5:
        warnings.append({'field': 'Lifetime', 'code': 'inconsistent', 'message': tr('new_member', lang)})

    return values, errors, warnings


# ---------------------------------------------------------------------------
# DỰ BÁO + GIẢI THÍCH
# ---------------------------------------------------------------------------
def display_score(percent):
    """
    Điểm nguy cơ hiển thị trên giao diện: làm tròn nửa lên, giống Math.round của frontend (scoreOf trong
    react_frontend/src/lib/risk.js). Không dùng round() của Python: round(70.5) = 70 (làm tròn về số chẵn).
    """
    return math.floor(float(percent) + 0.5)


def risk_label(percent, thresholds):
    """
    Cao >= 70% | Trung bình 50–70% (tính cả đúng 50%) | Thấp < 50%
    So ngưỡng trên ĐIỂM ĐÃ LÀM TRÒN (đúng con số người dùng nhìn thấy), không trên xác suất gốc:
    69,95% hiển thị là "70%" thì phải là Nguy cơ cao, không được hiện "70%" kèm nhãn Cần lưu ý.
    """
    score = display_score(percent)
    if score >= thresholds['high']:
        return 'Cao'
    if score >= thresholds['medium']:
        return 'Trung bình'
    return 'Thấp'


def _reason_item(field, state, impact, detail, lang, value, extra=None):
    title = TITLES[field][state][lang]
    item = {'field': field, 'state': state, 'title': title, 'detail': detail,
            'text': f"{title}. {detail}" if detail else title,
            'impact': round(float(impact), 4), 'value': value}
    if extra:
        item.update(extra)
    return item


def explain(values, region, bundle, lang, top_k=3):
    """
    Đóng góp của từng cột lên log-odds của Logistic Regression:
        contribution_i = coef_i * (x_i - mean_i) / std_i
    > 0 : làm TĂNG rủi ro so với một hội viên "trung bình" của thị trường
    < 0 : làm GIẢM rủi ro

    Hai cột tần suất tương quan rất mạnh (đa cộng tuyến) nên được GỘP thành
    một yếu tố "xu hướng tập luyện" với đóng góp = tổng 2 đóng góp.
    """
    ex, profile = bundle['explain'], bundle['profile']
    features = bundle['features']
    contrib = {f: ex['coef'][i] * (values[f] - ex['mean'][i]) / ex['scale'][i] for i, f in enumerate(features)}

    items = []
    for f in features:
        if f in (FREQ_TOTAL, FREQ_CURRENT):
            continue
        x = values[f]
        mean = profile[f]['mean']
        if f == GROUP:   # cột 0/1: so với "trung bình" không có nghĩa, nói tỷ lệ hội viên tham gia lớp nhóm
            state = 'high' if x >= 0.5 else 'low'
            detail = tr('group_detail', lang, pct=round(mean * 100))
        else:
            state = 'low' if x < mean else 'high'
            detail = tr('avg_detail', lang, value=fmt_value(f, x, region, lang), mean=fmt_value(f, mean, region, lang))
        items.append(_reason_item(f, state, contrib[f], detail, lang, x, {'mean': round(float(mean), 4)}))

    t, c = values[FREQ_TOTAL], values[FREQ_CURRENT]
    mean_now = profile[FREQ_CURRENT]['mean']
    nums = {'t': fmt_num(t, lang), 'c': fmt_num(c, lang), 'm': fmt_num(mean_now, lang)}
    if c <= t - 0.3:
        state, detail = 'down', tr('trend_detail', lang, **nums)
    elif c >= t + 0.3:
        state, detail = 'up', tr('trend_up', lang, **nums)
    else:
        state = 'stable_low' if c < mean_now else 'stable_high'
        detail = tr('trend_flat', lang, **nums)
    items.append(_reason_item('frequency_trend', state, contrib[FREQ_TOTAL] + contrib[FREQ_CURRENT], detail, lang, c,
                              {'values': {FREQ_TOTAL: t, FREQ_CURRENT: c}, 'mean': round(float(mean_now), 4)}))

    increasing = sorted([it for it in items if it['impact'] >= MIN_IMPACT], key=lambda it: -it['impact'])[:top_k]
    protective = sorted([it for it in items if it['impact'] <= -MIN_IMPACT], key=lambda it: it['impact'])[:top_k]
    for it in increasing:
        it['direction'] = 'increase'
    for it in protective:
        it['direction'] = 'decrease'
    return increasing, protective


def build_advice(level, reasons, lang):
    title, text = LEVEL_ADVICE[level][lang]
    actions = []
    if level != 'Thấp':
        for r in reasons:
            tip = ACTION_TIPS.get(r['field'], {}).get(lang)
            if tip and tip not in actions:
                actions.append(tip)
    return {'level': level, 'title': title, 'text': text, 'actions': actions}


def predict_probs(values_list, bundle):
    """
    Tính xác suất rời bỏ cho NHIỀU hội viên trong 1 lần gọi mô hình (nhanh hơn nhiều so với gọi từng người).
    values_list: danh sách dict 7 cột đã kiểm tra hợp lệ. Trả về danh sách xác suất (0..1) đúng thứ tự.
    """
    if not values_list:
        return []
    model = bundle['model']
    features = bundle['features']
    X = pd.DataFrame([[v[f] for f in features] for v in values_list], columns=features)
    positive_index = list(model.classes_).index(1)
    return [float(p) for p in model.predict_proba(X)[:, positive_index]]


def build_result(values, warnings, prob, region, bundle, lang):
    """Từ xác suất đã tính -> mức rủi ro, lý do, lời khuyên (dùng chung cho /predict và /predict-batch)."""
    percent = round(prob * 100, 2)
    level = risk_label(percent, bundle['thresholds'])
    reasons, protective = explain(values, region, bundle, lang)

    return {
        'ok': True,
        # --- 3 trường cũ: Node/Mongo đang dùng, giữ nguyên tên & giá trị ---
        'probability_percent': percent,
        'risk_level': level,                    # luôn là 'Cao' | 'Trung bình' | 'Thấp' (khóa ổn định)
        'model_used': MODEL_USED,
        # --- Thông tin thêm ---
        'risk_word': LEVEL_WORD[level][lang],   # chữ hiển thị theo ngôn ngữ: cao / high ...
        'lang': lang,
        'model_type': MODEL_TYPE,
        'model_name': bundle.get('model_name', MODEL_USED),
        'features_used': bundle['features'],
        'region': region,
        'region_label': REGION_LABEL[region][lang],
        'currency': bundle['currency'],
        'model_version': bundle['trained_at_utc'],
        'thresholds': bundle['thresholds'],
        'reasons': reasons,
        'protective_factors': protective,
        'warnings': warnings,
        'advice': build_advice(level, reasons, lang),
    }


def predict_one(raw, region=None, lang=None):
    region, bundle = get_bundle(region)
    lang = get_lang(lang, region)

    values, errors, warnings = validate(raw, region, bundle, lang)
    if errors:
        return {'ok': False, 'errors': errors}
    prob = predict_probs([values], bundle)[0]
    return build_result(values, warnings, prob, region, bundle, lang)


def predict_many(rows, region, lang):
    """
    Dự báo nhiều dòng: kiểm tra từng dòng, rồi đưa TẤT CẢ dòng hợp lệ vào mô hình MỘT lần.
    Dòng lỗi không làm hỏng các dòng khác. Kết quả giữ đúng thứ tự đầu vào.
    """
    region, bundle = get_bundle(region)
    results = [None] * len(rows)
    valid = []   # (vị trí, values, warnings)
    for i, row in enumerate(rows):
        if not isinstance(row, dict):
            results[i] = {'ok': False, 'errors': [{'field': None, 'message': tr('bad_row', lang)}]}
            continue
        values, errors, warnings = validate(row, region, bundle, lang)
        if errors:
            results[i] = {'ok': False, 'errors': errors}
        else:
            valid.append((i, values, warnings))

    probs = predict_probs([v for _, v, _ in valid], bundle)
    for (i, values, warnings), prob in zip(valid, probs):
        results[i] = build_result(values, warnings, prob, region, bundle, lang)
    return results


# ---------------------------------------------------------------------------
# ROUTES
# ---------------------------------------------------------------------------
def _region_error(e):
    return jsonify({'error': str(e)}), (400 if isinstance(e, ValueError) else 503)


@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'ok' if len(BUNDLES) == len(MODEL_FILES) else 'degraded',
        'model': MODEL_USED,
        'models': {k: {'loaded': k in BUNDLES,
                       'features': len(BUNDLES[k]['features']) if k in BUNDLES else None,
                       'trained_at_utc': BUNDLES[k]['trained_at_utc'] if k in BUNDLES else None}
                   for k in MODEL_FILES},
    })


@app.route('/model-info', methods=['GET'])
def model_info():
    """Frontend dùng để dựng form: khoảng hợp lệ, gói tập, đơn vị tiền."""
    try:
        region, bundle = get_bundle(request.args.get('region'))
    except (ValueError, LookupError) as e:
        return _region_error(e)
    lang = get_lang(request.args.get('lang'), region)

    fields = []
    for f in bundle['features']:
        p = bundle['profile'][f]
        fields.append({'name': f, 'label': label_of(f, lang), 'binary': f in bundle.get('binary_features', []),
                       'train_min': p['min'], 'train_max': p['max'], 'p05': p['p05'], 'p95': p['p95'],
                       'median': p['median'], 'mean': p['mean']})

    return jsonify({
        'region': region, 'lang': lang, 'region_label': REGION_LABEL[region][lang], 'currency': bundle['currency'],
        'contract_values': bundle['contract_values'], 'max_frequency': MAX_FREQ_PER_WEEK,
        'thresholds': bundle['thresholds'], 'data_kind': bundle['data_kind'],
        'model_name': bundle.get('model_name', MODEL_USED), 'features': bundle['features'],
        'model_version': bundle['trained_at_utc'], 'fields': fields,
    })


@app.route('/metrics', methods=['GET'])
def get_metrics():
    try:
        region, bundle = get_bundle(request.args.get('region'))
    except (ValueError, LookupError) as e:
        return _region_error(e)
    m = bundle['metrics']
    return jsonify({
        'region': region,
        'region_label': bundle['label_vi'],
        'model_name': bundle.get('model_name', MODEL_USED),
        'features': bundle['features'],
        'data_file': bundle['data_file'],
        'data_kind': bundle['data_kind'],
        'trained_at_utc': bundle['trained_at_utc'],
        'train_rows': m['train_rows'],
        'test_rows': m['test_rows'],
        'churn_rate': m.get('churn_rate'),
        'majority_baseline_accuracy': m['majority_baseline_accuracy'],
        'decision_rule': m['decision_rule'],
        'thresholds': bundle['thresholds'],
        'logistic': m['logistic'],
        'models': {'logistic': m['logistic']},   # giữ cấu trúc cũ (response.data.models.logistic)
        'comparison': bundle.get('comparison', []),
    })


@app.route('/predict', methods=['POST'])
def predict():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({'error': 'Body phải là JSON object.'}), 400
    try:
        result = predict_one(data, data.get('region'), data.get('lang'))
    except ValueError as e:
        return jsonify({'error': str(e)}), 400
    except LookupError as e:
        return jsonify({'error': str(e)}), 503
    except Exception as e:  # noqa: BLE001
        return jsonify({'error': f'Lỗi khi dự báo: {e}'}), 500

    if not result['ok']:
        return jsonify({'error': result['errors'][0]['message'], 'errors': result['errors']}), 422
    result.pop('ok')
    return jsonify(result)


@app.route('/predict-batch', methods=['POST'])
def predict_batch():
    """
    Body: { "region": "vn", "lang": "vi", "rows": [ {7 cột, fullName?, cột thừa...}, ... ] }
    Trả về kết quả từng dòng; dòng lỗi không làm hỏng các dòng khác.
    Tối ưu tốc độ: kiểm tra từng dòng, rồi tính xác suất cho TẤT CẢ dòng hợp lệ trong 1 lần gọi mô hình.
    """
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or not isinstance(data.get('rows'), list):
        return jsonify({'error': "Body phải có dạng { region, lang, rows: [...] }."}), 400
    rows = data['rows']
    if not rows:
        return jsonify({'error': 'Danh sách rows đang trống.'}), 400
    if len(rows) > MAX_BATCH_ROWS:
        return jsonify({'error': f'Tối đa {MAX_BATCH_ROWS} dòng mỗi lần.'}), 413

    try:
        region, _ = get_bundle(data.get('region'))
        lang = get_lang(data.get('lang'), region)
        results = predict_many(rows, region, lang)   # 1 lần gọi mô hình cho cả lô
        summary = {'total': len(rows), 'ok': 0, 'failed': 0, 'Cao': 0, 'Trung bình': 0, 'Thấp': 0}
        for i, (row, r) in enumerate(zip(rows, results)):
            r['row'] = i + 1
            if isinstance(row, dict) and row.get('fullName'):
                r['fullName'] = row['fullName']
            if r['ok']:
                summary['ok'] += 1
                summary[r['risk_level']] += 1
            else:
                summary['failed'] += 1
    except ValueError as e:
        return jsonify({'error': str(e)}), 400
    except LookupError as e:
        return jsonify({'error': str(e)}), 503

    return jsonify({'region': region, 'lang': lang, 'summary': summary, 'results': results})


if __name__ == '__main__':
    # Chạy local: python app.py. Trên Vercel, Vercel tự dùng biến `app` ở trên (xem DEPLOY.md), không chạy khối này.
    app.run(port=int(os.environ.get('PORT', 5000)))