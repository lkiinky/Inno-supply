// แสดงตารางขนาดสินค้าจาก /data/sizes.json (แก้ไขได้ที่หน้า /admin)
(function () {
  var box = document.querySelector('[data-sizes]');
  if (!box) return;
  var product = box.getAttribute('data-sizes');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  fetch('/data/sizes.json', { cache: 'no-cache' })
    .then(function (r) { return r.ok ? r.json() : {}; })
    .then(function (data) {
      var list = (data && data[product]) || [];
      if (!list.length) return;
      var hasName = list.some(function (s) { return s.name; });
      var hasType = list.some(function (s) { return s.type; });
      var hasNote = list.some(function (s) { return s.note; });
      var head = '<tr>' + (hasName ? '<th>รุ่น / ชื่อ</th>' : '') + '<th>ขนาด (ก × ย × ส)</th>' +
        (hasType ? '<th>รูปแบบ</th>' : '') + (hasNote ? '<th>หมายเหตุ</th>' : '') + '</tr>';
      var rows = list.map(function (s) {
        var dims = [s.w, s.l, s.h].filter(function (v) { return v !== '' && v != null; }).join(' × ');
        return '<tr>' + (hasName ? '<td>' + esc(s.name) + '</td>' : '') +
          '<td>' + esc(dims) + (dims && s.unit ? ' ' + esc(s.unit) : '') + '</td>' +
          (hasType ? '<td>' + esc(s.type) + '</td>' : '') +
          (hasNote ? '<td>' + esc(s.note) + '</td>' : '') + '</tr>';
      }).join('');
      box.innerHTML = '<h3>ขนาดที่มีให้เลือก</h3><div class="size-table-wrap"><table class="spec-table"><thead>' +
        head + '</thead><tbody>' + rows + '</tbody></table></div>';
      box.hidden = false;
    })
    .catch(function () {});
})();
