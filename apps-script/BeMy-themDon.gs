/* ===== v9 (20/12/2026): Bé My TỰ NHẬP ĐƠN MỚI khi người báo đơn xác nhận "đúng rồi" =====
 * Dán đoạn này vào CUỐI file Mã.gs của dự án "Bé My - cửa đơn hàng",
 * rồi thêm 1 dòng vào doPost (xem hướng dẫn), sau đó Triển khai > Quản lý > Sửa > Phiên bản mới.
 *
 * body: { key, action:'themDon', nguoi, idTin,
 *         khach, sdt, diaChi, ngayNhan:'dd/MM/yyyy', dongGoi, ghiChu,
 *         items:[{ ten:'Thịt 1 trứng', sl:42, donVi:'bánh', donGia(tuỳ chọn), soBanh(tuỳ chọn) }] }
 * - Không có đơn giá thì lấy theo bảng giá sỉ bên dưới.
 * - idTin = mã tin nhắn Zalo xác nhận, để 1 tin không bị nhập 2 lần.
 * - Không có SĐT/địa chỉ thì tự lấy theo đơn gần nhất của khách cùng tên (hàm timKhach).
 */
var GIA_SI = {
  'bo ngo': 13000, 'xuc xich': 13000, 'xuc xich phomai': 13000, 'ga nam': 13000, 'xa xiu': 13000, 'xa xiu phomai': 13000,
  'thit 1 trung': 8000, 'thit trung': 8000, 'thit': 8000, 'thit 2 trung': 10000, 'com dua': 10000, 'dau dua': 7000, 'dau': 7000,
  'kimsa trung muoi': 8500, 'kim sa': 8500, 'socola chay': 8500, 'gao lut': 3500, 'nguyen cam': 3500,
  'chay sua': 3000, 'thit hanh mini': 4500, 'chay sua tui 500gr': 30000
};
var TEN_CHUAN = {
  'thit': 'Thịt 1 trứng', 'thit trung': 'Thịt 1 trứng', 'dau': 'Đậu dừa', 'xuc xich': 'Xúc xích phomai', 'xa xiu': 'Xá xíu phomai'
};

function giaTheoTen(ten) {
  var k = boDauVN(ten).replace(/^banh (bao )?/, '').replace(/^nhan /, '');
  return GIA_SI[k] || 0;
}

function themDon(body) {
  var items = body.items || [];
  if (!items.length) return { ok: false, loi: 'thieu items' };
  if (!body.khach) return { ok: false, loi: 'thieu ten khach' };
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sh = ss.getSheetByName(TRANG_DON);
  var idTin = String(body.idTin || '').trim();

  // chống nhập trùng: idTin đã ghi trong cột Ghi chú
  if (idTin) {
    var cuoi0 = sh.getLastRow();
    var tu = Math.max(2, cuoi0 - 500);
    var gc = sh.getRange(tu, 15, cuoi0 - tu + 1, 1).getValues();
    for (var g = 0; g < gc.length; g++) if (String(gc[g][0]).indexOf('[zalo:' + idTin + ']') >= 0)
      return { ok: true, trung: true, ma: String(sh.getRange(tu + g, 3).getValue()) };
  }

  // thiếu SĐT / địa chỉ thì lấy theo khách cũ cùng tên
  var sdt = String(body.sdt || '').replace(/\D/g, ''), diaChi = String(body.diaChi || '');
  if (!sdt || !diaChi) {
    var tk = timKhach(String(body.khach));
    if (tk.ok && tk.ds.length && tk.ds[0].dung) {
      if (!sdt) sdt = String(tk.ds[0].sdt).replace(/\D/g, '');
      if (!diaChi) diaChi = tk.ds[0].diaChi;
    }
  }
  if (sdt && sdt.charAt(0) !== '0') sdt = '0' + sdt;

  var tz = 'Asia/Ho_Chi_Minh', bay = new Date();
  var ngayNhan = bay;
  if (body.ngayNhan) {
    var p = String(body.ngayNhan).split('/');
    if (p.length === 3) ngayNhan = new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0]));
  }
  var ma = 'DP' + Utilities.formatDate(bay, tz, 'yyMMdd') + '-' + (10000 + Math.floor(Math.random() * 90000));
  var thang = Utilities.formatDate(bay, tz, 'yyyy-MM');
  var ghiChu = 'Bé My nhập từ nhóm Báo đơn' + (body.nguoi ? ' (' + body.nguoi + ' xác nhận)' : '') +
               (body.ghiChu ? ' | ' + body.ghiChu : '') + (idTin ? ' [zalo:' + idTin + ']' : '');

  var rows = [], tong = 0, soBanhTong = 0, thieuGia = [];
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    var sl = Number(it.sl) || 0;
    var ten = TEN_CHUAN[boDauVN(it.ten)] || String(it.ten);
    var gia = Number(it.donGia) || giaTheoTen(ten);
    if (!gia) thieuGia.push(ten);
    var soBanh = Number(it.soBanh) || sl;
    rows.push([bay, thang, ma, String(body.khach), sdt ? "'" + sdt : '', diaChi, ngayNhan,
               String(body.dongGoi || 'Đóng túi 6 bánh'), ten, sl, String(it.donVi || 'bánh'), gia, sl * gia, soBanh,
               ghiChu, 'Chờ xác nhận']);
    tong += sl * gia; soBanhTong += soBanh;
  }
  if (thieuGia.length) return { ok: false, loi: 'khong co gia: ' + thieuGia.join(', ') };

  var dau = sh.getLastRow() + 1;
  if (dau + rows.length - 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), rows.length + 50);
  sh.getRange(dau, 1, rows.length, 16).setValues(rows);
  // cột Q:T: nếu dòng trên có công thức thường (không phải ARRAYFORMULA) thì chép xuống
  var ct = sh.getRange(dau - 1, 17, 1, 4).getFormulasR1C1()[0];
  if (ct.join('') !== '') sh.getRange(dau - 1, 17, 1, 4).copyTo(sh.getRange(dau, 17, rows.length, 4));

  theoDoi().appendRow([bay, ma, 'themDon', String(body.nguoi || ''), soBanhTong + ' bánh, ' + tong + 'đ']);
  return { ok: true, ma: ma, dong: dau, soBanh: soBanhTong, tong: tong, sdt: sdt, diaChi: diaChi };
}
