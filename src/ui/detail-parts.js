/** Rows for a label/value list. */
export function detailRows(rows) {
  const list = document.createElement("dl");
  list.className = "detail-rows";
  for (const [label, value] of rows) {
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    list.append(dt, dd);
  }
  return list;
}
