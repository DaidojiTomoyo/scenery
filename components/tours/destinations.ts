export type SceneDestination = {
  id: string;
  index: string;
  name: string;
  city: string;
  region: string;
  href: string;
  coordinates: string;
  cover: string;
  coverAlt: string;
  summary: string;
  metrics: readonly string[];
  highlights: readonly string[];
};

export const westLake: SceneDestination = {
  id: "west-lake",
  index: "01",
  name: "西湖",
  city: "杭州",
  region: "浙江",
  href: "/west-lake",
  coordinates: "30°15′N · 120°09′E",
  cover: "/covers/west-lake.webp",
  coverAlt: "清晨苏堤柳荫与远眺雷峰塔",
  summary: "苏堤六桥、曲院荷风、平湖水院与保俶山脊，步移景异。",
  metrics: ["18 处观景点", "10.6 公里环湖步道", "步行 · 泛舟"],
  highlights: ["苏堤春晓", "平湖秋月", "曲院风荷", "宝石流霞"],
};

export const dongqian: SceneDestination = {
  id: "dongqian",
  index: "02",
  name: "东钱湖",
  city: "宁波",
  region: "浙江",
  href: "/dongqian",
  coordinates: "29°46′N · 121°40′E",
  cover: "/covers/dongqian.webp",
  coverAlt: "小普陀亲水石阶望水上观音与远山",
  summary: "陶公长堤、霞屿禅寺、日月坡孤树、帆船港与韩岭水街。",
  metrics: ["14 处观景点", "陶公堤与南岸绿道", "步行 · 泛舟"],
  highlights: ["小普陀", "月波书楼", "日月坡", "韩岭美术馆"],
};

export const summerPalace: SceneDestination = {
  id: "summer-palace",
  index: "03",
  name: "颐和园",
  city: "北京",
  region: "北京",
  href: "/summer-palace",
  coordinates: "39°59′N · 116°16′E",
  cover: "/covers/summer-palace.webp",
  coverAlt: "知春亭临湖远望万寿山佛香阁与长廊",
  summary: "万寿山佛香阁、七百米彩画长廊、清晏石舫与玉泉山借景塔影。",
  metrics: ["8 处核心观景点", "长廊与万寿山登顶中轴", "步行 · 泛舟"],
  highlights: ["知春亭", "佛香阁", "长廊画境", "清晏舫"],
};

export const scenes: readonly SceneDestination[] = [westLake, dongqian, summerPalace];
