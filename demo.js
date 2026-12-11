// Выдуманный пример для показа без входа (?demo).
const Demo = (() => {
  const L = (t, x, extra) => Object.assign({ t, x }, extra || {});
  const ru = {
    projects: [{ id: "demo-1", title: "Маяк", isSeries: false, updated: Date.now(), script: { format: "screenplay",
      characters: [
        { id: "c1", name: "ВЕРА", role: "Главный герой", oneLine: "Смотрительница маяка, которая не любит гостей.", want: "Тишины.", need: "Снова доверять людям." },
        { id: "c2", name: "ЛЁВА", role: "", oneLine: "Курьер, застрявший на острове из-за шторма.", want: "Уехать первым же катером.", need: "" }],
      parts: [{ title: "", lines: [
        L("sceneHeading", "ИНТ. МАЯК — КУХНЯ — ВЕЧЕР", { p: 0, n: "1" }),
        L("action", "Маленькая кухня под винтовой лестницей. За окном темнеет море. ВЕРА (40) ставит чайник и считает спички в коробке."),
        L("action", "Стук в дверь. Вера замирает."),
        L("character", "ВЕРА"), L("parenthetical", "(не оборачиваясь)"), L("dialogue", "Катер ушёл час назад."),
        L("character", "ЛЁВА (З.К.)"), L("dialogue", "Я как раз про это. Он ушёл без меня."),
        L("action", "Вера открывает. На пороге ЛЁВА (25) в мокрой куртке, с коробкой в руках.", { rev: "blue" }),
        L("character", "ЛЁВА"), L("dialogue", "Вам посылка. И, кажется, я у вас ночую."),
        L("sceneHeading", "НАТ. ПРИЧАЛ — НОЧЬ", { p: 11, n: "2" }),
        L("action", "Волны бьют в сваи. Лёва привязывает коробку к перилам, чтобы не унесло."),
        L("character", "ЛЁВА"), L("dialogue", "А что в ней хоть?"),
        L("character", "ВЕРА"), L("dialogue", "Лампа. Запасная. Третья за год."),
        L("transition", "ЗТМ.")] }] } }],
    notes: [{ id: "n1", text: "Вера считает спички — вернуть это в финале.", projectID: "demo-1", created: Date.now() - 3600e3, scene: { heading: "ИНТ. МАЯК — КУХНЯ — ВЕЧЕР" } },
            { id: "n2", text: "Идея: история целиком в одном лифте.", projectID: "", created: Date.now() - 86400e3, scene: null }] };
  return { data: () => JSON.parse(JSON.stringify(ru)) };
})();
