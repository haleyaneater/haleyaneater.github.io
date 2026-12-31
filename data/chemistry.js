// 化学：数据文件（格式说明见 chinese.js 顶部注释）
window.DATA_CHEMISTRY = {
  id: "chemistry",
  name: "化学",
  color: "#be185d",
  chapters: [
    { id: "h-1", name: "物质的量" }
  ],
  items: [
    {
      id: "h-n-1",
      kind: "note",
      chapter: "h-1",
      title: "物质的量四个基本公式",
      tags: ["物质的量", "摩尔", "气体摩尔体积"],
      body: "**n = m / M**（n：物质的量，m：质量，M：摩尔质量）\n**n = N / N_A**（N：微粒数，N_A ≈ 6.02 × 10²³ mol⁻¹）\n**n = V / V_m**（气体，V_m ≈ 22.4 L/mol，仅适用于标准状况）\n**c = n / V(aq)**（c：物质的量浓度，V(aq)：溶液体积）"
    },
    {
      id: "h-q-1",
      kind: "question",
      chapter: "h-1",
      tags: ["物质的量", "气体摩尔体积"],
      stem: "标准状况下，22.4 L O₂ 的物质的量为",
      options: ["0.5 mol", "1 mol", "2 mol", "22.4 mol"],
      answer: "B",
      analysis: "标准状况下 V_m ≈ 22.4 L/mol，n = V / V_m = 22.4 / 22.4 = 1 mol。"
    }
  ]
};
