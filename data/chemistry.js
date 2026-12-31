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
      body: "**$n = \\dfrac{m}{M}$**（$n$：物质的量，$m$：质量，$M$：摩尔质量）\n**$n = \\dfrac{N}{N_A}$**（$N$：微粒数，$N_A \\approx 6.02 \\times 10^{23}\\ \\mathrm{mol^{-1}}$）\n**$n = \\dfrac{V}{V_m}$**（气体，$V_m \\approx 22.4\\ \\mathrm{L/mol}$，仅适用于标准状况）\n**$c = \\dfrac{n}{V(\\mathrm{aq})}$**（$c$：物质的量浓度，$V(\\mathrm{aq})$：溶液体积）"
    },
    {
      id: "h-q-1",
      kind: "question",
      chapter: "h-1",
      tags: ["物质的量", "气体摩尔体积"],
      stem: "标准状况下，$22.4\\ \\mathrm{L}$ 的 $\\mathrm{O_2}$ 的物质的量为",
      options: ["$0.5\\ \\mathrm{mol}$", "$1\\ \\mathrm{mol}$", "$2\\ \\mathrm{mol}$", "$22.4\\ \\mathrm{mol}$"],
      answer: "B",
      analysis: "标准状况下 $V_m \\approx 22.4\\ \\mathrm{L/mol}$，$n = \\dfrac{V}{V_m} = \\dfrac{22.4}{22.4} = 1\\ \\mathrm{mol}$。"
    }
  ]
};
