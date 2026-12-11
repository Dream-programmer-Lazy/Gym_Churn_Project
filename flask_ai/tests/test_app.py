"""
Kiểm thử tự động cho Flask AI (không cần mạng, không cần MongoDB).
Chạy trong thư mục flask_ai:   python -m unittest discover -s tests -v
"""
import os
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ.pop('AI_API_KEY', None)   # khóa được đặt riêng trong từng test

import app as ai  # noqa: E402

VALID_VN = {
    'Contract_period': 6, 'Month_to_end_contract': 3, 'Lifetime': 4, 'Age': 28,
    'Avg_class_frequency_total': 2.0, 'Avg_class_frequency_current_month': 1.8,
    'Group_visits': 1,
}


class Base(unittest.TestCase):
    def setUp(self):
        self.client = ai.app.test_client()
        self._key = ai.AI_API_KEY
        ai.AI_API_KEY = ''

    def tearDown(self):
        ai.AI_API_KEY = self._key

    def predict(self, body):
        return self.client.post('/predict', json=body)


class HealthAndKey(Base):
    def test_ai_01_health_reports_both_models(self):
        """UT-AI-01: /health báo cả 2 mô hình đã nạp, 7 cột"""
        r = self.client.get('/health')
        self.assertEqual(r.status_code, 200)
        data = r.get_json()
        self.assertEqual(data['status'], 'ok')
        for region in ('vn', 'global'):
            self.assertTrue(data['models'][region]['loaded'])
            self.assertEqual(data['models'][region]['features'], 7)

    def test_ai_02_api_key_required_except_health(self):
        """UT-AI-02: Có AI_API_KEY -> thiếu/sai khóa bị 401, /health vẫn mở, đúng khóa thì qua"""
        ai.AI_API_KEY = 'khoa-thu-nghiem-123'
        self.assertEqual(self.client.get('/health').status_code, 200)
        self.assertEqual(self.predict(VALID_VN).status_code, 401)
        wrong = self.client.post('/predict', json=VALID_VN, headers={'X-AI-Key': 'sai'})
        self.assertEqual(wrong.status_code, 401)
        non_ascii = self.client.post('/predict', json=VALID_VN, headers={'X-AI-Key': 'khóa-có-dấu'.encode('utf-8')})
        self.assertEqual(non_ascii.status_code, 401)   # không được thành 500
        ok = self.client.post('/predict', json=VALID_VN, headers={'X-AI-Key': 'khoa-thu-nghiem-123'})
        self.assertEqual(ok.status_code, 200)


class Prediction(Base):
    def test_ai_03_valid_prediction_shape(self):
        """UT-AI-03: Dự báo hợp lệ -> phần trăm 0..100, mức đúng ngưỡng, lý do tối đa 3"""
        r = self.predict({**VALID_VN, 'region': 'vn', 'lang': 'vi'})
        self.assertEqual(r.status_code, 200)
        d = r.get_json()
        self.assertTrue(0 <= d['probability_percent'] <= 100)
        self.assertEqual(d['risk_level'], ai.risk_label(d['probability_percent'], d['thresholds']))
        self.assertLessEqual(len(d['reasons']), 3)
        self.assertLessEqual(len(d['protective_factors']), 3)
        self.assertEqual(d['region'], 'vn')

    def test_ai_04_threshold_boundaries(self):
        """UT-AI-04: Ngưỡng 70 / 50 so trên điểm đã làm tròn (điểm người dùng thấy)"""
        th = ai.BUNDLES['vn']['thresholds']
        self.assertEqual(th, {'high': 70.0, 'medium': 50.0})
        cases = [(100, 'Cao'), (70, 'Cao'), (69.95, 'Cao'), (69.5, 'Cao'), (69.49, 'Trung bình'),
                 (50, 'Trung bình'), (49.8, 'Trung bình'), (49.5, 'Trung bình'), (49.49, 'Thấp'), (0, 'Thấp')]
        for percent, level in cases:
            with self.subTest(percent=percent):
                self.assertEqual(ai.risk_label(percent, th), level)

    def test_ai_08_score_and_level_always_agree(self):
        """UT-AI-08 (D-05): Điểm hiển thị (làm tròn nửa lên như frontend) và mức nguy cơ luôn khớp nhau"""
        self.assertEqual([ai.display_score(x) for x in (69.5, 70.5, 49.5, 49.49, 0.5)], [70, 71, 50, 49, 1])
        th = ai.BUNDLES['vn']['thresholds']
        for i in range(0, 10001):
            percent = round(i / 100, 2)
            score = ai.display_score(percent)
            expected = 'Cao' if score >= 70 else 'Trung bình' if score >= 50 else 'Thấp'
            self.assertEqual(ai.risk_label(percent, th), expected, percent)

    def test_ai_05_risk_moves_with_behaviour(self):
        """UT-AI-05: Cùng hội viên, tần suất tập giảm mạnh + hợp đồng sắp hết -> điểm cao hơn"""
        engaged = {**VALID_VN, 'Avg_class_frequency_total': 3, 'Avg_class_frequency_current_month': 3.2,
                   'Contract_period': 12, 'Month_to_end_contract': 10, 'Lifetime': 12}
        dropping = {**engaged, 'Avg_class_frequency_current_month': 0.3, 'Contract_period': 1,
                    'Month_to_end_contract': 0, 'Lifetime': 1}
        p_engaged = self.predict(engaged).get_json()['probability_percent']
        p_dropping = self.predict(dropping).get_json()['probability_percent']
        self.assertGreater(p_dropping, p_engaged)

    def test_ai_06_default_language_by_market(self):
        """UT-AI-06: Không gửi lang -> vn trả tiếng Việt, global trả tiếng Anh"""
        vn = self.predict({**VALID_VN, 'region': 'vn'}).get_json()
        gl = self.predict({**VALID_VN, 'region': 'global'}).get_json()
        self.assertEqual(vn['lang'], 'vi')
        self.assertEqual(gl['lang'], 'en')
        self.assertEqual(gl['currency'], 'USD')

    def test_ai_07_comma_decimal_and_extra_columns(self):
        """UT-AI-07: Chấp nhận số thập phân dấu phẩy "2,5" và bỏ qua cột thừa"""
        body = {**VALID_VN, 'Avg_class_frequency_total': '2,5', 'fullName': 'Nguyễn Văn A', 'gender': 1}
        self.assertEqual(self.predict(body).status_code, 200)


class Validation(Base):
    def assert_422(self, body, field):
        r = self.predict(body)
        self.assertEqual(r.status_code, 422, r.get_json())
        self.assertIn(field, [e['field'] for e in r.get_json()['errors']])

    def test_val_01_missing_field(self):
        """UT-VAL-01: Thiếu cột -> 422 kèm tên cột"""
        body = dict(VALID_VN)
        body.pop('Age')
        self.assert_422(body, 'Age')

    def test_val_02_not_number_bool_nan_negative(self):
        """UT-VAL-02: Chữ, true/false, NaN, số âm -> 422"""
        self.assert_422({**VALID_VN, 'Age': 'hai mươi'}, 'Age')
        self.assert_422({**VALID_VN, 'Age': True}, 'Age')
        self.assert_422({**VALID_VN, 'Age': 'nan'}, 'Age')
        self.assert_422({**VALID_VN, 'Lifetime': -1}, 'Lifetime')

    def test_val_03_business_rules(self):
        """UT-VAL-03: Gói 0 tháng, tháng còn lại > gói, quá 7 buổi/tuần -> 422"""
        self.assert_422({**VALID_VN, 'Contract_period': 0, 'Month_to_end_contract': 0}, 'Contract_period')
        self.assert_422({**VALID_VN, 'Contract_period': 3, 'Month_to_end_contract': 5}, 'Month_to_end_contract')
        self.assert_422({**VALID_VN, 'Avg_class_frequency_current_month': 8}, 'Avg_class_frequency_current_month')

    def test_val_04_warnings_do_not_block(self):
        """UT-VAL-04: Gói lạ (4 tháng) hoặc số liệu bất thường -> vẫn dự báo, kèm cảnh báo"""
        r = self.predict({**VALID_VN, 'Contract_period': 4, 'Month_to_end_contract': 2, 'Age': 95})
        self.assertEqual(r.status_code, 200)
        codes = {w['code'] for w in r.get_json()['warnings']}
        self.assertIn('unseen_category', codes)
        self.assertIn('out_of_range', codes)

    def test_val_05_bad_region_and_body(self):
        """UT-VAL-05: Thị trường lạ -> 400; body không phải object JSON -> 400"""
        self.assertEqual(self.predict({**VALID_VN, 'region': 'jp'}).status_code, 400)
        self.assertEqual(self.client.post('/predict', data='abc', content_type='application/json').status_code, 400)
        self.assertEqual(self.client.post('/predict', json=[1, 2]).status_code, 400)


class Batch(Base):
    def test_bat_01_mixed_rows_keep_order(self):
        """UT-BAT-01: Lô có dòng lỗi: dòng lỗi không làm hỏng dòng khác, giữ đúng thứ tự, tóm tắt đúng"""
        rows = [VALID_VN, {**VALID_VN, 'Age': ''}, 'không phải object', {**VALID_VN, 'fullName': 'Trần B'}]
        r = self.client.post('/predict-batch', json={'region': 'vn', 'rows': rows})
        self.assertEqual(r.status_code, 200)
        d = r.get_json()
        self.assertEqual([x['row'] for x in d['results']], [1, 2, 3, 4])
        self.assertEqual([x['ok'] for x in d['results']], [True, False, False, True])
        self.assertEqual(d['results'][3]['fullName'], 'Trần B')
        s = d['summary']
        self.assertEqual((s['total'], s['ok'], s['failed']), (4, 2, 2))
        self.assertEqual(s['Cao'] + s['Trung bình'] + s['Thấp'], 2)

    def test_bat_02_batch_equals_single(self):
        """UT-BAT-02: Điểm khi chấm theo lô bằng điểm khi chấm từng người"""
        rows = [VALID_VN, {**VALID_VN, 'Avg_class_frequency_current_month': 0.2, 'Month_to_end_contract': 0}]
        batch = self.client.post('/predict-batch', json={'region': 'vn', 'rows': rows}).get_json()['results']
        for row, res in zip(rows, batch):
            single = self.predict(row).get_json()
            self.assertEqual(res['probability_percent'], single['probability_percent'])

    def test_bat_03_limits(self):
        """UT-BAT-03: Lô rỗng -> 400; quá 5.000 dòng -> 413; thiếu rows -> 400"""
        self.assertEqual(self.client.post('/predict-batch', json={'rows': []}).status_code, 400)
        self.assertEqual(self.client.post('/predict-batch', json={'region': 'vn'}).status_code, 400)
        too_many = self.client.post('/predict-batch', json={'rows': [VALID_VN] * 5001})
        self.assertEqual(too_many.status_code, 413)


class Info(Base):
    def test_inf_01_model_info_and_metrics(self):
        """UT-INF-01: /model-info trả gói tập theo thị trường; /metrics có chỉ số đánh giá"""
        vn = self.client.get('/model-info?region=vn').get_json()
        gl = self.client.get('/model-info?region=global').get_json()
        self.assertEqual(vn['contract_values'], [1, 3, 6, 12])
        self.assertEqual(gl['contract_values'], [1, 6, 12])
        m = self.client.get('/metrics?region=vn').get_json()
        for k in ('accuracy', 'recall', 'f1'):
            self.assertIn(k, {key.lower() for key in m['logistic']})



class GroupVisits(Base):
    def test_ai_gv_01_binary_only(self):
        """UT-AI-GV-01: Group_visits chỉ nhận 0 hoặc 1"""
        r = self.predict({**VALID_VN, 'Group_visits': 2, 'lang': 'vi'})
        self.assertEqual(r.status_code, 422)
        self.assertIn('chỉ nhận 0', r.get_json()['error'])
        self.assertEqual(self.predict({**VALID_VN, 'Group_visits': 0}).status_code, 200)

    def test_ai_gv_02_missing_group_visits(self):
        """UT-AI-GV-02: thiếu Group_visits -> 422 'Thiếu', không tự điền giá trị"""
        body = {k: v for k, v in VALID_VN.items() if k != 'Group_visits'}
        r = self.predict({**body, 'lang': 'vi'})
        self.assertEqual(r.status_code, 422)
        self.assertTrue(r.get_json()['error'].startswith('Thiếu'))

    def test_ai_gv_03_model_info_marks_binary(self):
        """UT-AI-GV-03: /model-info đánh dấu Group_visits là cột 0/1 và không còn cột chi tiêu thêm"""
        info = self.client.get('/model-info?region=vn&lang=vi').get_json()
        names = [f['name'] for f in info['fields']]
        self.assertIn('Group_visits', names)
        self.assertNotIn('Avg_additional_charges_total', names)
        self.assertTrue(next(f for f in info['fields'] if f['name'] == 'Group_visits')['binary'])


if __name__ == '__main__':
    unittest.main()
