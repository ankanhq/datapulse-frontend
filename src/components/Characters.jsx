// Characters people can use as their profile picture. The 3D pictures are Fluent Emoji
// by Microsoft (MIT, see public/characters/LICENSE.txt); each stands on its own colour.

/** name: [label, light colour, deep colour] */
export const GROUPS = [
  {
    title: "People",
    items: {
      maya: ["Dark hair", "#FFD98A", "#FFB454"],
      amara: ["Curly hair", "#9BE3FF", "#38B6F0"],
      nora: ["Headscarf", "#CDEFD6", "#7FCFA0"],
      leo: ["Beard", "#FFC9BD", "#F58F7C"],
      arjun: ["Turban", "#D9CDF9", "#A48BE8"],
      kai: ["Short hair", "#BFE6F5", "#5CC2EE"],
      mimi: ["Pigtails", "#FFD3E4", "#F58DB6"],
      ruby: ["Red hair", "#C9F0EA", "#66CDBD"],
    },
  },
  {
    title: "Dress up",
    items: {
      astronaut: ["Astronaut", "#5A6BC8", "#232C66"],
      ninja: ["Ninja", "#FFC1A8", "#F0784A"],
      hero: ["Superhero", "#FFE48A", "#FFC02E"],
      wizard: ["Wizard", "#D9CDF9", "#9B7FE6"],
      chef: ["Chef", "#BFE6F5", "#6FC3EA"],
      artist: ["Artist", "#CDEFD6", "#7FCFA0"],
      detective: ["Detective", "#FFE0B8", "#F5B26B"],
      princess: ["Princess", "#FFD3E4", "#F58DB6"],
    },
  },
  {
    title: "Animals",
    items: {
      fox: ["Fox", "#BFE9FF", "#5CC2EE"],
      cat: ["Cat", "#D9CDF9", "#A48BE8"],
      dog: ["Dog", "#BFE9FF", "#5CC2EE"],
      panda: ["Panda", "#FFE48A", "#FFC02E"],
      bear: ["Bear", "#CDEFD6", "#7FCFA0"],
      koala: ["Koala", "#FFD3E4", "#F58DB6"],
      lion: ["Lion", "#9BE3FF", "#38B6F0"],
      tiger: ["Tiger", "#C9F0EA", "#66CDBD"],
      rabbit: ["Rabbit", "#FFC9BD", "#F58F7C"],
      frog: ["Frog", "#FFE48A", "#FFC02E"],
      monkey: ["Monkey", "#CDEFD6", "#7FCFA0"],
      penguin: ["Penguin", "#BFE9FF", "#5CC2EE"],
      owl: ["Owl", "#FFE0B8", "#F5B26B"],
      chick: ["Chick", "#9BE3FF", "#38B6F0"],
      unicorn: ["Unicorn", "#FFF0B8", "#FFD84D"],
      dino: ["Dinosaur", "#FFD3E4", "#F58DB6"],
    },
  },
  {
    title: "Fun",
    items: {
      robot: ["Robot", "#9BE3FF", "#1E9FE0"],
      alien: ["Alien", "#8C7AE6", "#4B3AA8"],
      ghost: ["Ghost", "#8FA2F0", "#5A63D8"],
      pumpkin: ["Pumpkin", "#8C7AE6", "#4B3AA8"],
      sun: ["Sunshine", "#9BE3FF", "#38B6F0"],
      snowman: ["Snowman", "#9BD0F5", "#4C9BD9"],
      teddy: ["Teddy", "#FFD3E4", "#F58DB6"],
      octopus: ["Octopus", "#BFE9FF", "#5CC2EE"],
    },
  },
];
const ALL = Object.assign({}, ...GROUPS.map((g) => g.items));
export const isCharacter = (name) => Object.hasOwn(ALL, name);

export default function Character({ name, className = "" }) {
  const [, light, deep] = ALL[name];
  return (
    <span className={`block ${className}`} style={{ background: `radial-gradient(circle at 32% 22%, ${light}, ${deep} 95%)` }}>
      <img src={`/characters/${name}.webp`} alt="" width="192" height="192" loading="lazy" decoding="async" draggable="false" className="character h-full w-full" />
    </span>
  );
}
