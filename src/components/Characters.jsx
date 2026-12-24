// Rowmira's own profile pictures: little creatures built from stacked rows, like the logo,
// and small sea pictures. The program that models them is scripts/characters.c.

/** name: [label, light colour, deep colour] */
export const GROUPS = [
  {
    title: "Rowmira rows",
    items: {
      splash: ["Splash", "#FFF0B8", "#FFC93A"],
      sunny: ["Sunny", "#CFF1FF", "#5CC2EE"],
      sleepy: ["Sleepy", "#5A6BC8", "#232C66"],
      cool: ["Cool", "#FFE3D6", "#F79A7C"],
      music: ["Music", "#CFF1FF", "#5CC2EE"],
      reader: ["Reader", "#FFF0B8", "#FFC93A"],
      ribbon: ["Ribbon", "#D9F5E3", "#7FCFA0"],
      sprout: ["Sprout", "#FFE1EC", "#F58DB6"],
    },
  },
  {
    title: "Animals",
    items: {
      fox: ["Fox", "#CFF1FF", "#5CC2EE"],
      cat: ["Cat", "#FFE3D6", "#F79A7C"],
      rabbit: ["Rabbit", "#E9E0FF", "#A48BE8"],
      bear: ["Bear", "#D9F5E3", "#7FCFA0"],
      panda: ["Panda", "#CFF1FF", "#5CC2EE"],
      frog: ["Frog", "#FFE1EC", "#F58DB6"],
      penguin: ["Penguin", "#FFF0B8", "#FFC93A"],
      koala: ["Koala", "#FFE3D6", "#F79A7C"],
      axolotl: ["Axolotl", "#CFF1FF", "#5CC2EE"],
      lion: ["Lion", "#3C93CC", "#0B4F7F"],
      chick: ["Chick", "#E9E0FF", "#A48BE8"],
      owl: ["Owl", "#D9F5E3", "#7FCFA0"],
      unicorn: ["Unicorn", "#5A6BC8", "#232C66"],
      dino: ["Dinosaur", "#FFF0B8", "#FFC93A"],
      whale: ["Whale", "#FFE1EC", "#F58DB6"],
      octopus: ["Octopus", "#FFF0B8", "#FFC93A"],
    },
  },
  {
    title: "At sea",
    scene: true, // a whole picture, edge to edge
    items: {
      sailboat: ["Sailboat", "#B3E0F6", "#3CA1D7"],
      paperboat: ["Paper boat", "#FECBB0", "#4D97C9"],
      lighthouse: ["Lighthouse", "#717072", "#557091"],
      island: ["Island", "#8ABDBC", "#76A5B0"],
      iceberg: ["Iceberg", "#BED8F3", "#54ACD7"],
      whaletail: ["Whale tail", "#7989C0", "#5379BC"],
      surfboard: ["Surfboard", "#FED0A4", "#B1BAA9"],
      balloon: ["Balloon", "#D9E4DD", "#C4D9E0"],
      shell: ["Pearl shell", "#57B4D8", "#A68C8F"],
      treasure: ["Treasure", "#737E7D", "#A18869"],
      starfish: ["Starfish", "#96D3D1", "#7BAAA4"],
      jellyfish: ["Jellyfish", "#9E92CE", "#373965"],
      submarine: ["Submarine", "#78BEDA", "#3E7093"],
      turtle: ["Turtle", "#A3E2D7", "#61A996"],
      anchor: ["Anchor", "#6CAEB9", "#B2B48A"],
      fish: ["Blue fish", "#EEC0BF", "#E2ACA2"],
    },
  },
  {
    title: "Dress up",
    items: {
      astronaut: ["Astronaut", "#5A6BC8", "#232C66"],
      wizard: ["Wizard", "#FFF0B8", "#FFC93A"],
      ninja: ["Ninja", "#FFE3D6", "#F79A7C"],
      chef: ["Chef", "#3C93CC", "#0B4F7F"],
      royal: ["Royal", "#E9E0FF", "#A48BE8"],
      diver: ["Diver", "#3C93CC", "#0B4F7F"],
      detective: ["Detective", "#D9F5E3", "#7FCFA0"],
      pirate: ["Pirate", "#CFF1FF", "#5CC2EE"],
    },
  },
  {
    title: "Fun",
    items: {
      robot: ["Robot", "#3C93CC", "#0B4F7F"],
      alien: ["Alien", "#5A6BC8", "#232C66"],
      ghost: ["Ghost", "#E9E0FF", "#A48BE8"],
      monster: ["Monster", "#FFE1EC", "#F58DB6"],
      pumpkin: ["Pumpkin", "#5A6BC8", "#232C66"],
      cactus: ["Cactus", "#FFE3D6", "#F79A7C"],
      coffee: ["Coffee", "#FFF0B8", "#FFC93A"],
      cloud: ["Cloud", "#3C93CC", "#0B4F7F"],
    },
  },
];
const ALL = Object.assign({}, ...GROUPS.map((g) => g.items));
const SCENES = GROUPS.find((g) => g.scene).items;
export const isCharacter = (name) => Object.hasOwn(ALL, name);

export default function Character({ name, className = "" }) {
  const [, light, deep] = ALL[name];
  return (
    <span className={`block ${className}`} style={{ background: `radial-gradient(circle at 32% 22%, ${light}, ${deep} 95%)` }}>
      <img src={`/characters/${name}.webp`} alt="" width="224" height="224" loading="lazy" decoding="async" draggable="false" className={`${Object.hasOwn(SCENES, name) ? "scene" : "character"} h-full w-full`} />
    </span>
  );
}
