// 数学：数据文件（格式说明见 chinese.js 顶部注释）
window.DATA_MATH = {
  id: "math",
  name: "数学",
  color: "#2563eb",
  chapters: [
    { id: "m-1", name: "集合" }
  ],
  items: [
    {
      id: "m-n-1",
      kind: "note",
      chapter: "m-1",
      title: "集合中元素的三个特性",
      tags: ["集合", "元素"],
      body: "**确定性**：给定的集合，它的元素必须是确定的。\n**互异性**：一个给定集合中的元素是互不相同的，相同的只能算一个。\n**无序性**：集合中的元素没有先后顺序。"
    },
    {
      id: "m-q-1",
      kind: "question",
      chapter: "m-1",
      tags: ["集合", "交集"],
      stem: "已知集合 A = {1, 2}，B = {1, 2, 3}，则 A ∩ B =",
      options: ["{1}", "{2}", "{1, 2}", "{1, 2, 3}"],
      answer: "C",
      analysis: "交集取两个集合的公共元素。A 中的元素 1、2 都在 B 中，所以 A ∩ B = A = {1, 2}。"
    }
  ]
};
