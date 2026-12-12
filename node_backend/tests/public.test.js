/**
 * API chấm điểm dùng thử (công khai): không cần đăng nhập, có giới hạn tần suất,
 * còn các API nội bộ vẫn phải đăng nhập. Không cần Flask, không kết nối MongoDB.
 */
const { test, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, call } = require('./helpers');
const { resetAll, MAX_PER_IP } = require('../middleware/publicLimit');

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.close(); });
afterEach(() => resetAll());

test('PUB-01: /api/predict/csv không cần token (thiếu file -> 400 kèm câu lỗi, không phải 401)', async () => {
    const r = await call(srv.url, 'POST', '/api/predict/csv', { body: {} });
    assert.equal(r.status, 400);
    assert.match(r.body.error, /CSV/);
});

test('PUB-02: các API nội bộ vẫn chặn người chưa đăng nhập', async () => {
    for (const path of ['/api/customers', '/api/settings/model-versions']) {
        const r = await call(srv.url, 'GET', path);
        assert.equal(r.status, 401, path);
    }
});

test('PUB-03: quá số lần gọi trong một khoảng thời gian -> 429 kèm câu báo chờ', async () => {
    for (let i = 0; i < MAX_PER_IP; i += 1) {
        const r = await call(srv.url, 'POST', '/api/predict/csv', { body: {} });
        assert.equal(r.status, 400);
    }
    const r = await call(srv.url, 'POST', '/api/predict/csv', { body: {} });
    assert.equal(r.status, 429);
    assert.match(r.body.error, /thử lại sau \d+ phút/);
});

const { parseCsv, pickFeatures, parseChurn } = require('../utils/ai');

test('PUB-04: đọc được file CSV 7 cột của phòng tập (Full_name, Member_ID, Churn), không thiếu cột nào', () => {
    const csv = 'Contract_period,Group_visits,Age,Month_to_end_contract,Lifetime,Avg_class_frequency_total,'
        + 'Avg_class_frequency_current_month,Member_ID,Full_name,Churn\n'
        + '6,1,29,5,3,0.02,0,KAG-0001,Maya Stone,0\n';
    const { rows, missingColumns } = parseCsv(Buffer.from(csv));
    assert.deepEqual(missingColumns, []);
    assert.equal(rows[0].fullName, 'Maya Stone');
    assert.equal(rows[0].memberId, 'KAG-0001');
    assert.equal(parseChurn(rows[0].Churn), 0);
    assert.equal(pickFeatures(rows[0]).Group_visits, 1);
});

test('PUB-05: cột lớp nhóm nhận cả chữ Có / Không; Churn trống -> null', () => {
    assert.equal(pickFeatures({ Group_visits: 'Có' }).Group_visits, 1);
    assert.equal(pickFeatures({ Group_visits: 'không' }).Group_visits, 0);
    assert.equal(pickFeatures({ Group_visits: '' }).Group_visits, undefined);
    assert.equal(parseChurn(''), null);
    assert.equal(parseChurn('1'), 1);
});

test('PUB-06: đọc được file CSV Việt Nam: tiêu đề tiếng Việt, số thập phân dấu phẩy trong ngoặc kép', () => {
    const csv = 'Thời hạn gói tập đã đăng ký (tháng),"Tham gia lớp tập nhóm (1 = có, 0 = không)",Tuổi của hội viên,'
        + 'Số tháng còn lại của gói tập,Số tháng kể từ lần đăng ký đầu tiên,Số buổi tập trung bình mỗi tuần kể từ khi đăng ký,'
        + 'Số buổi tập trung bình mỗi tuần trong tháng này,Member_ID,Full_name,Churn\r\n'
        + '6,0,33,"6,0",1,"0,955","0,955",DEMO-0001,Đỗ Bảo Trâm,1\r\n';
    const { rows, missingColumns } = parseCsv(Buffer.from(csv));
    assert.deepEqual(missingColumns, []);
    assert.deepEqual(pickFeatures(rows[0]), {
        Contract_period: 6, Group_visits: 0, Age: 33, Month_to_end_contract: 6, Lifetime: 1,
        Avg_class_frequency_total: 0.955, Avg_class_frequency_current_month: 0.955,
    });
    assert.equal(rows[0].fullName, 'Đỗ Bảo Trâm');
    assert.equal(rows[0].memberId, 'DEMO-0001');
    assert.equal(parseChurn(rows[0].Churn), 1);
});

test('PUB-07: file "Xuất CSV" của trang Hội viên (VI và EN) nhập lại được, đủ 7 cột', () => {
    // Đúng tiêu đề Members.jsx tạo ra (react_frontend/src/pages/Members.jsx, exportCsv)
    const headers = {
        vi: ['Họ và tên', 'Số điện thoại', 'Tuổi', 'Gói tập (tháng)', 'Còn lại của hợp đồng (tháng)', 'Thời gian là hội viên (tháng)',
            'Tần suất tập trung bình (buổi/tuần)', 'Tần suất tập tháng này (buổi/tuần)', 'Tham gia lớp tập nhóm (0/1)',
            'Điểm nguy cơ (%)', 'Đánh giá nguy cơ rời bỏ', 'Trạng thái chăm sóc'],
        en: ['Full name', 'Phone number', 'Age', 'Plan (months)', 'Time left on contract (months)', 'Member for (months)',
            'Average weekly visits (visits/week)', 'Weekly visits this month (visits/week)', 'Joins group classes (0/1)',
            'Risk score (%)', 'Retention Risk', 'Outreach status'],
    };
    for (const [lang, h] of Object.entries(headers)) {
        const csv = `${h.join(',')}\nMai Thu Lan,,29,1,1,3,2.1,0,0,79,Nguy cơ cao,Chưa liên hệ\n`;
        const { rows, missingColumns } = parseCsv(Buffer.from(csv));
        assert.deepEqual(missingColumns, [], lang);
        assert.equal(rows[0].fullName, 'Mai Thu Lan');
        assert.equal(pickFeatures(rows[0]).Group_visits, 0);
    }
});
