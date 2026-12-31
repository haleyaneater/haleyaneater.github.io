// 语文：数据文件
// 改完保存，在 Git Bash 里 commit + push 就能更新网站。
//
// 所有学科通用格式：
//   id      学科编号（英文，和文件名、index.html 里的脚本对应）
//   name    显示名称
//   color   主题色（卡片左侧竖条）
//   chapters 章节列表：{ id: "英文编号", name: "显示名" }
//   items   内容条目：
//     kind: "note" 笔记 | "question" 题目
//     chapter: 所属章节 id
//     tags: 标签数组（用于筛选和搜索）
//     笔记：title + body（body 里可用 **加粗**，换行直接回车）
//     题目：stem 题干 + options 选项（不带 A/B/C/D，页面自动编号）+ answer 答案 + analysis 解析
//     带图的题目加一个 figure 字段：figure: "assets/img/文件名.png"（图片放在 assets/img/ 下）
//     公式：任何位置都可以写 LaTeX —— 行内写 $...$，独立成行写 $$...$$
//           例：$x^2 + y^2 = r^2$、$$\frac{a}{b}$$、$\dfrac{1}{2}mv^2$、$\sqrt{3}$、$\vec{F}$、$\angle ABC$
window.DATA_CHINESE = {
  id: "chinese",
  name: "语文",
  color: "#c2410c",
  chapters: [
    { id: "c-1", name: "文言文 · 劝学" }
  ],
  items: [
    {
      id: "c-n-1",
      kind: "note",
      chapter: "c-1",
      title: "《劝学》重点通假字",
      tags: ["劝学", "通假字"],
      body: "**輮以为轮**：“輮”通“煣”，用火烤使木材弯曲。\n**虽有槁暴**：“有”通“又”；“暴”通“曝”，晒干。\n**则知明而行无过矣**：“知”通“智”，智慧。\n**君子生非异也**：“生”通“性”，天赋、资质。"
    },
    {
      id: "c-q-1",
      kind: "question",
      chapter: "c-1",
      tags: ["劝学", "通假字"],
      stem: "《劝学》中“君子生非异也”的“生”通哪个字？",
      options: ["性", "升", "声", "胜"],
      answer: "A",
      analysis: "“生”通“性”，指天赋、资质。全句意为：君子的天赋资质与一般人没有差别，只是善于借助外物罢了。"
    }
  ]
};
