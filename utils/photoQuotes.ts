// Captions written on Polaroid ornaments. Order matters: quote #10 (index 9)
// is always placed on the last photo; the rest are randomly sampled per ride.
export const PHOTO_QUOTES: string[] = [
  "只要你拥有朋友，你就是这个世界上最富有的人。",
  "如果你觉得孤单，别忘了抬头看看我们共同拥有的这片星空。",
  "我们一路走来，都在寻找那个能让灵魂停泊的港湾。",
  "在生命的每一个阶段，你都有权利去拥有那些让你发光的人。",
  "明天又是新的一天。",
  "我们都生活在阴沟里，但仍有人仰望星空。",
  "世界很大，我们总会在更好的地方重逢。",
  "在这个忙碌的世界里，偶尔停下来感受风也很重要",
  "有些瞬间虽然短暂，但它们在记忆里闪闪发光。",
  "如果见不到你，祝你早安，午安，晚安。",
  "在繁星点点的夜空下，每一个普通的愿望都值得被认真对待",
  "星河滚烫，你是人间理想。",
  "每一段旅程，都是为了遇见更好的自己。",
  "别急，美好的事情总会慢慢发生",
  "心之所向，素履以往。",
  "你比你想象的更勇敢，也更强大。",
  "即使世界再喧嚣，也总有一个角落为你安静。",
  "有些朋友，只要一见面，就好像从来没有分开过。",
  "吃饱喝足，一切烦恼都会自动消失。",
  "人生苦短，不如先吃一块蛋糕。",
  "别太严肃了，我们只是来地球体验生活的。",
  "祝你拥有一个像刚出炉的面包一样温暖的日子。",
  "及时行乐，抓住每一天，让生命非凡。",
  "念念不忘，必有回响。",
  "爱是唯一能够超越时间与空间的事物。",
  "当我对世界感到厌倦时，我会去看看那些美好的旧时光",
];

export const FORCED_LAST_PHOTO_QUOTE_INDEX = 9;

/**
 * Picks one caption per photo. Quote #10 is always included and assigned to
 * the final (topmost) photo; the other slots are filled with unique random
 * quotes from the remaining pool.
 */
export const pickPhotoCaptions = (photoCount: number): string[] => {
  if (photoCount <= 0) return [];

  const forcedQuote = PHOTO_QUOTES[FORCED_LAST_PHOTO_QUOTE_INDEX];
  const pool = PHOTO_QUOTES.filter(
    (_, index) => index !== FORCED_LAST_PHOTO_QUOTE_INDEX
  );

  // Fisher-Yates shuffle so captions/positions vary on every journey.
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const captions: string[] = [];
  for (let i = 0; i < photoCount - 1; i++) {
    captions.push(pool[i % pool.length]);
  }
  captions.push(forcedQuote);
  return captions;
};
