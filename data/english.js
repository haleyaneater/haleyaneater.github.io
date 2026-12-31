// 英语：数据文件（格式说明见 chinese.js 顶部注释）
window.DATA_ENGLISH = {
  id: "english",
  name: "英语",
  color: "#7c3aed",
  chapters: [
    { id: "e-1", name: "定语从句" }
  ],
  items: [
    {
      id: "e-n-1",
      kind: "note",
      chapter: "e-1",
      title: "定语从句关系词速查",
      tags: ["定语从句", "关系词"],
      body: "**who / whom**：先行词指人，who 作主语，whom 作宾语。\n**which**：先行词指物，作主语或宾语。\n**whose**：表示所属关系，指人或物。\n**that**：指人或物，作主语或宾语。\n**when / where / why**：分别在从句中作时间、地点、原因状语。"
    },
    {
      id: "e-q-1",
      kind: "question",
      chapter: "e-1",
      tags: ["定语从句", "关系词"],
      stem: "The book ______ I bought yesterday is very interesting.",
      options: ["who", "which", "whose", "where"],
      answer: "B",
      analysis: "先行词 the book 指物，关系词在从句中作 bought 的宾语，用 which（或 that）。"
    }
  ]
};
