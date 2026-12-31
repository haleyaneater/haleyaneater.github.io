// 物理：数据文件（格式说明见 chinese.js 顶部注释）
window.DATA_PHYSICS = {
  id: "physics",
  name: "物理",
  color: "#0f766e",
  chapters: [
    { id: "p-1", name: "运动的描述" },
    { id: "p-2", name: "匀变速直线运动" }
  ],
  items: [
    {
      id: "p-n-1",
      kind: "note",
      chapter: "p-1",
      title: "质点",
      tags: ["质点", "理想模型"],
      body: "**定义**：忽略物体的大小和形状，把它简化为一个有质量的点。\n**条件**：物体的大小、形状对所研究的问题影响可以忽略。\n例如：研究地球公转时地球可看作质点；研究地球自转时则不能。"
    },
    {
      id: "p-q-1",
      kind: "question",
      chapter: "p-1",
      tags: ["质点", "理想模型"],
      stem: "下列关于质点的说法中，正确的是",
      options: [
        "体积很小的物体一定可以看作质点",
        "研究地球自转时，地球可以看作质点",
        "研究火车从北京开往上海的时间时，火车可以看作质点",
        "只有质量很小的物体才能看作质点"
      ],
      answer: "C",
      analysis: "能否看作质点取决于物体的大小和形状对所研究问题的影响能否忽略，与体积、质量大小无关，A、D 错。研究地球自转时不能忽略地球的形状，B 错。研究火车两地运行时间时车长可以忽略，C 对。"
    },
    {
      id: "p-n-2",
      kind: "note",
      chapter: "p-2",
      title: "匀变速直线运动三个基本公式",
      tags: ["匀变速直线运动", "运动学公式"],
      body: "**速度公式**\n$$v = v_0 + at$$\n**位移公式**\n$$x = v_0 t + \\frac{1}{2} a t^2$$\n**速度-位移关系**\n$$v^2 - v_0^2 = 2ax$$\n三个公式共涉及 $v_0$、$v$、$a$、$x$、$t$ 五个量，已知其中三个可求另外两个。"
    },
    {
      id: "p-q-2",
      kind: "question",
      chapter: "p-2",
      tags: ["匀变速直线运动", "运动学公式"],
      stem: "一物体由静止开始以 $2\\ \\mathrm{m/s^2}$ 的加速度做匀加速直线运动，$3\\ \\mathrm{s}$ 末的速度大小为",
      options: ["$3\\ \\mathrm{m/s}$", "$5\\ \\mathrm{m/s}$", "$6\\ \\mathrm{m/s}$", "$9\\ \\mathrm{m/s}$"],
      answer: "C",
      analysis: "由 $v = v_0 + at$，$v_0 = 0$，$a = 2\\ \\mathrm{m/s^2}$，$t = 3\\ \\mathrm{s}$，得 $v = 2 \\times 3 = 6\\ \\mathrm{m/s}$。"
    }
  ]
};
