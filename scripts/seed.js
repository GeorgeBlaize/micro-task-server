import 'dotenv/config';
import { connectDB, getCollections } from '../src/config/db.js';

const SEED_TAG = true;

const demoWorkers = [
  { name: 'Rafiul Islam', email: 'demo.worker1@tasknest.dev', coins: 480 },
  { name: 'Sadia Chowdhury', email: 'demo.worker2@tasknest.dev', coins: 425 },
  { name: 'Imran Kabir', email: 'demo.worker3@tasknest.dev', coins: 390 },
  { name: 'Farhana Akter', email: 'demo.worker4@tasknest.dev', coins: 310 },
  { name: 'Tanvir Ahmed', email: 'demo.worker5@tasknest.dev', coins: 265 },
  { name: 'Mehnaz Rahman', email: 'demo.worker6@tasknest.dev', coins: 190 },
].map((w) => ({
  ...w,
  role: 'worker',
  photoURL: `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(w.name)}`,
  seed: SEED_TAG,
  created_at: new Date(),
}));

const demoBuyer = {
  name: 'TaskNest Demo Buyer',
  email: 'demo.buyer@tasknest.dev',
  role: 'buyer',
  coins: 500,
  photoURL: 'https://api.dicebear.com/9.x/notionists/svg?seed=TaskNest%20Demo%20Buyer',
  seed: SEED_TAG,
  created_at: new Date(),
};

function daysFromNow(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

const demoTasks = [
  {
    task_title: 'Watch our product launch video and leave a genuine comment',
    task_detail:
      'Watch the full 3-minute launch video on our YouTube channel and leave a thoughtful comment (at least 15 words) sharing your honest first impression.',
    required_workers: 50,
    payable_amount: 5,
    completion_date: daysFromNow(10),
    submission_info: 'Paste a link/screenshot of your comment on the video.',
    task_image_url: 'https://picsum.photos/seed/tasknest-video/600/400',
  },
  {
    task_title: 'Follow our Instagram page and share today’s post to your story',
    task_detail:
      'Follow @tasknest.app on Instagram and repost today’s announcement to your story for at least 12 hours.',
    required_workers: 100,
    payable_amount: 3,
    completion_date: daysFromNow(7),
    submission_info: 'Screenshot of your story with our post visible.',
    task_image_url: 'https://picsum.photos/seed/tasknest-instagram/600/400',
  },
  {
    task_title: 'Test our mobile app onboarding flow and report bugs',
    task_detail:
      'Install the TaskNest beta app, complete the onboarding flow end to end, and report any bugs, confusing steps, or crashes you hit.',
    required_workers: 25,
    payable_amount: 15,
    completion_date: daysFromNow(14),
    submission_info: 'A short written bug report or "no issues found" with your device model.',
    task_image_url: 'https://picsum.photos/seed/tasknest-app/600/400',
  },
  {
    task_title: 'Write a short review of your TaskNest experience',
    task_detail:
      'Write an honest, 80-120 word review describing your experience as a Worker or Buyer on TaskNest so far.',
    required_workers: 40,
    payable_amount: 8,
    completion_date: daysFromNow(12),
    submission_info: 'Paste your written review text directly into the submission box.',
    task_image_url: 'https://picsum.photos/seed/tasknest-review/600/400',
  },
  {
    task_title: 'Subscribe to our YouTube channel and watch the latest upload',
    task_detail:
      'Subscribe to the TaskNest YouTube channel and watch our most recent upload for at least 2 minutes.',
    required_workers: 75,
    payable_amount: 4,
    completion_date: daysFromNow(9),
    submission_info: 'Screenshot showing your subscription and watch history.',
    task_image_url: 'https://picsum.photos/seed/tasknest-youtube/600/400',
  },
  {
    task_title: 'Complete a 2-minute survey about remote work habits',
    task_detail:
      'Fill out our short Google Form survey about your remote work habits. Takes about 2 minutes.',
    required_workers: 150,
    payable_amount: 2,
    completion_date: daysFromNow(5),
    submission_info: 'Screenshot of the survey submission confirmation screen.',
    task_image_url: 'https://picsum.photos/seed/tasknest-survey/600/400',
  },
].map((t) => ({
  ...t,
  buyer_email: demoBuyer.email,
  buyer_name: demoBuyer.name,
  seed: SEED_TAG,
  created_at: new Date(),
}));

async function seed() {
  await connectDB();
  const { users, tasks } = getCollections();

  await users.deleteMany({ seed: true });
  await tasks.deleteMany({ seed: true });

  await users.insertMany([...demoWorkers, demoBuyer]);
  await tasks.insertMany(demoTasks);

  console.log(`Seeded ${demoWorkers.length} demo workers, 1 demo buyer, and ${demoTasks.length} demo tasks.`);
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
