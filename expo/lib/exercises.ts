import { CURL_NAME } from "./workouts";

/** A short written example of one exercise: what it works, how to set up, and how to do a rep. */
export type ExerciseGuide = { muscles: string; setup: string; steps: string[]; tip: string };

/** The weight exercises offered on Log workout, beside "Curls" and the person's own names. */
export const COMMON_EXERCISES = [
  "Bench press",
  "Squat",
  "Deadlift",
  "Overhead press",
  "Barbell row",
  "Lat pulldown",
  "Leg press",
  "Seated cable row",
  "Assisted dips",
  "Incline chest press",
  "S bar curls",
  "Dumbbell fly",
  "Incline dumbbell curl",
  "Dumbbell bench press",
  "Cable curl",
  "Seated tricep extension",
];

// Every listed exercise has a guide here; the test fails when one is added without it.
const GUIDES: Record<string, ExerciseGuide> = {
  "Bench press": {
    muscles: "Chest, front of the shoulders, triceps",
    setup: "Lie on a flat bench with your eyes under the bar and your feet flat on the floor. Grip the bar a little wider than your shoulders.",
    steps: [
      "Squeeze your shoulder blades together and lift the bar off the rack until it is over your chest.",
      "Lower the bar slowly to the middle of your chest, elbows at about 45 degrees from your sides.",
      "Touch your chest lightly, without bouncing.",
      "Press the bar back up until your arms are straight.",
    ],
    tip: "Use a spotter or the safety bars when the weight is heavy.",
  },
  Squat: {
    muscles: "Thighs, glutes, lower back",
    setup: "Rest the bar across your upper back, not your neck. Stand with your feet about shoulder width apart and toes turned out slightly.",
    steps: [
      "Take a breath and brace your stomach.",
      "Push your hips back and bend your knees, as if sitting down on a chair.",
      "Go down until your thighs are about level with the floor, chest up and heels down.",
      "Push through your whole foot to stand back up.",
    ],
    tip: "Keep your knees pointing the same way as your toes; don't let them fall inward.",
  },
  Deadlift: {
    muscles: "Back of the thighs, glutes, back, grip",
    setup: "Stand with the bar over the middle of your feet, feet hip width apart. Bend down and grip the bar just outside your legs.",
    steps: [
      "Flatten your back, lift your chest and pull your shoulders down.",
      "Push the floor away with your legs and keep the bar close to your shins.",
      "As the bar passes your knees, bring your hips forward and stand tall.",
      "Lower it the same way: hips back first, then bend your knees.",
    ],
    tip: "If your back rounds, the weight is too heavy for now.",
  },
  "Overhead press": {
    muscles: "Shoulders, triceps, upper chest",
    setup: "Stand with the bar resting on the front of your shoulders, hands just outside shoulder width and elbows slightly in front of the bar.",
    steps: [
      "Tighten your stomach and glutes so your lower back doesn't arch.",
      "Press the bar straight up, moving your head back a little to let it pass.",
      "Finish with your arms straight and the bar over the middle of your feet.",
      "Lower it under control to your shoulders.",
    ],
    tip: "Don't lean back to finish a rep; drop the weight instead.",
  },
  "Barbell row": {
    muscles: "Middle of the back, lats, biceps",
    setup: "Hold the bar with your hands just outside your knees. Bend your knees a little and hinge forward until your chest is close to level with the floor, back flat.",
    steps: [
      "Let the bar hang at arm's length below your chest.",
      "Pull it to your lower ribs, leading with your elbows.",
      "Squeeze your shoulder blades together for a moment.",
      "Lower the bar slowly until your arms are straight.",
    ],
    tip: "Keep your upper body still; if you have to jerk upright, go lighter.",
  },
  "Lat pulldown": {
    muscles: "Lats (the sides of the back), biceps",
    setup: "Set the thigh pad so your legs are held snugly. Grip the bar a little wider than your shoulders, palms facing away, and sit down with your arms straight.",
    steps: [
      "Lean back slightly and lift your chest.",
      "Pull the bar down to your upper chest, driving your elbows down toward your hips.",
      "Pause for a moment with your shoulder blades squeezed.",
      "Let the bar rise slowly until your arms are straight again.",
    ],
    tip: "Pull to your chest, never behind your neck.",
  },
  "Leg press": {
    muscles: "Thighs, glutes",
    setup: "Sit with your back and hips flat against the pad. Place your feet shoulder width apart in the middle of the platform.",
    steps: [
      "Press the platform up and release the safety handles.",
      "Lower the weight slowly until your knees are bent to about 90 degrees.",
      "Push through your heels until your legs are almost straight.",
      "Lock the safety handles before you take your feet off.",
    ],
    tip: "Don't lock your knees at the top, and keep your hips down on the seat.",
  },
  "Seated cable row": {
    muscles: "Middle of the back, lats, biceps",
    setup: "Sit with your feet on the plates and your knees slightly bent. Hold the handle with your arms straight and sit up tall.",
    steps: [
      "Pull the handle to your stomach, keeping your elbows close to your sides.",
      "Squeeze your shoulder blades together at the end.",
      "Let your arms straighten slowly, keeping your back upright.",
    ],
    tip: "Row with your arms and back; don't rock your body back and forth.",
  },
  "Assisted dips": {
    muscles: "Triceps, chest, front of the shoulders",
    setup: "Choose the assistance weight: more weight makes the dip easier. Grip the handles and kneel or stand on the pad with your arms straight.",
    steps: [
      "Lean forward slightly and keep your shoulders down, away from your ears.",
      "Bend your elbows and lower yourself until your upper arms are about level with the floor.",
      "Press back up until your arms are straight.",
    ],
    tip: "Stop the descent when your shoulders start to feel stretched; deeper is not better.",
  },
  "Incline chest press": {
    muscles: "Upper chest, front of the shoulders, triceps",
    setup: "Set the seat so the handles line up with your upper chest. Sit with your back flat on the pad and your feet on the floor.",
    steps: [
      "Grip the handles with your wrists straight.",
      "Press up and forward until your arms are almost straight.",
      "Return slowly until your hands are beside your chest.",
    ],
    tip: "Keep your shoulder blades back against the pad for the whole set.",
  },
  "S bar curls": {
    muscles: "Biceps, forearms",
    setup: "Stand holding the S-shaped (EZ) bar on its angled grips, palms up, arms straight and elbows at your sides.",
    steps: [
      "Curl the bar up toward your shoulders without moving your elbows forward.",
      "Squeeze your biceps at the top.",
      "Lower the bar slowly until your arms are straight.",
    ],
    tip: "If you have to swing your body to lift it, the bar is too heavy.",
  },
  "Dumbbell fly": {
    muscles: "Chest, front of the shoulders",
    setup: "Lie on a flat bench holding a dumbbell in each hand above your chest, palms facing each other and elbows slightly bent.",
    steps: [
      "Open your arms out to the sides in a wide arc, keeping the same small bend in your elbows.",
      "Stop when the weights are about level with your chest.",
      "Bring them back together over your chest, as if hugging a large tree.",
    ],
    tip: "Use lighter weights than for a bench press; this is a stretch, not a press.",
  },
  "Incline dumbbell curl": {
    muscles: "Biceps",
    setup: "Set a bench to about 45 to 60 degrees. Sit back with a dumbbell in each hand and let your arms hang straight down, palms forward.",
    steps: [
      "Curl both weights up, keeping your upper arms pointing at the floor.",
      "Squeeze at the top.",
      "Lower slowly until your arms hang straight again.",
    ],
    tip: "Keep your head and shoulders on the bench; start lighter than your standing curl.",
  },
  "Dumbbell bench press": {
    muscles: "Chest, front of the shoulders, triceps",
    setup: "Sit on a flat bench with the dumbbells on your thighs, then lie back and bring them up beside your chest. Feet flat on the floor.",
    steps: [
      "Press both weights up until your arms are straight above your chest.",
      "Lower them slowly until your elbows are just below the bench, at about 45 degrees from your sides.",
      "Press back up without knocking the weights together.",
    ],
    tip: "To finish, bring the weights to your thighs and sit up; don't drop them to the sides.",
  },
  "Cable curl": {
    muscles: "Biceps, forearms",
    setup: "Clip a straight or angled bar to the low pulley. Stand facing the machine, a step back, holding the bar palms up with your arms straight.",
    steps: [
      "Curl the bar up to your shoulders with your elbows held at your sides.",
      "Pause for a moment at the top.",
      "Lower slowly until your arms are straight, keeping the cable tight.",
    ],
    tip: "Stand tall and still; the pull should come only from your arms.",
  },
  "Seated tricep extension": {
    muscles: "Triceps",
    setup: "Sit upright holding one dumbbell with both hands and raise it overhead with your arms straight.",
    steps: [
      "Keep your upper arms beside your ears and your elbows pointing forward.",
      "Bend your elbows and lower the weight behind your head.",
      "Straighten your arms to lift it back up.",
    ],
    tip: "Don't let your elbows flare out wide or your lower back arch.",
  },
  [CURL_NAME.dumbbell]: {
    muscles: "Biceps, forearms",
    setup: "Stand with a dumbbell in each hand, arms straight at your sides and palms facing forward.",
    steps: [
      "Curl the weights up toward your shoulders, keeping your elbows at your sides.",
      "Squeeze your biceps at the top.",
      "Lower slowly until your arms are straight.",
    ],
    tip: "You can lift both arms together or one at a time; either way, don't swing.",
  },
  [CURL_NAME.bar]: {
    muscles: "Biceps, forearms",
    setup: "Stand holding the curl bar on its angled grips, palms up, hands about shoulder width apart and arms straight.",
    steps: [
      "Curl the bar up toward your shoulders without moving your elbows forward.",
      "Squeeze your biceps at the top.",
      "Lower the bar slowly until your arms are straight.",
    ],
    tip: "Keep your back straight; leaning back means the bar is too heavy.",
  },
};

const BY_KEY = new Map(Object.entries(GUIDES).map(([name, guide]) => [name.toLowerCase(), guide]));

/** The built-in example for an exercise name, however it is capitalised, or undefined for a name of the person's own. */
export function exerciseGuide(name: string): ExerciseGuide | undefined {
  return BY_KEY.get(name.trim().toLowerCase());
}
