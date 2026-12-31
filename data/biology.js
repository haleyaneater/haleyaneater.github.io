// 生物：数据文件（格式说明见 chinese.js 顶部注释）
window.DATA_BIOLOGY = {
  id: "biology",
  name: "生物",
  color: "#15803d",
  chapters: [
    { id: "b-1", name: "细胞中的元素和化合物" }
  ],
  items: [
    {
      id: "b-n-1",
      kind: "note",
      chapter: "b-1",
      title: "组成细胞的元素",
      tags: ["元素", "大量元素", "微量元素"],
      body: "**大量元素**：C、H、O、N、P、S、K、Ca、Mg\n**微量元素**：Fe、Mn、B、Zn、Mo、Cu\n**基本元素**：C、H、O、N；其中 **C 是最基本元素**\n**主要元素**：C、H、O、N、P、S"
    },
    {
      id: "b-q-1",
      kind: "question",
      chapter: "b-1",
      tags: ["元素", "微量元素"],
      stem: "下列元素中，属于人体细胞中微量元素的是",
      options: ["Ca", "Mg", "Fe", "K"],
      answer: "C",
      analysis: "Fe 属于微量元素；Ca、Mg、K 都属于大量元素。"
    }
  ]
};
