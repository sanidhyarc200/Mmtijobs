// src/components/chatBrain.js
// The "brain" for the MMTI assistant — a free, rule-based NLU engine that
// answers the wide range of questions people actually ask a job portal, and
// stays live-aware by reading the real jobs data from localStorage.
//
// Design:
//  - normalize() cleans the user text.
//  - Each intent has weighted trigger phrases; we score every intent and pick
//    the strongest match (longer phrase = stronger signal).
//  - Some replies are functions so they can use live job data (counts,
//    locations, fields, salaries) — that's what makes it feel smart.
//  - Job-field / location detection runs before the generic fallback.

export const WHATSAPP =
  'https://wa.me/919516422456?text=Hello%20I%20need%20help%20from%20MMTI%20Jobs';
const PHONES = '9993826661 / 9516422456';
const EMAIL = 'mmtijobs@gmail.com';

const A = {
  jobs: { label: 'Browse Jobs', to: '/jobs' },
  profile: { label: 'Create Profile', to: '/onboarding' },
  register: { label: 'Register Company', to: '/register-company' },
  post: { label: 'Post a Job', to: '/post-job' },
  resume: { label: 'Resume Builder', to: '/resume-builder/start' },
  reset: { label: 'Reset Password', to: '/reset-password' },
  about: { label: 'About MMTI', to: '/about' },
  whatsapp: { label: 'Chat on WhatsApp', href: WHATSAPP },
};

/* ------------------------------------------------------------------ */
/* Live job data helpers                                              */
/* ------------------------------------------------------------------ */

function activeJobs() {
  try {
    return (JSON.parse(localStorage.getItem('jobs')) || []).filter(
      (j) => !j.status || j.status === 'active'
    );
  } catch {
    return [];
  }
}

const jobText = (j) =>
  `${j.title || ''} ${j.company || ''} ${(j.tags || []).join(' ')} ${j.description || ''}`.toLowerCase();

// Job "fields" mapped to the words that identify them.
const FIELDS = {
  sales: ['sales', 'salesman', 'sales executive', 'business development', 'bd'],
  marketing: ['marketing', 'digital marketing', 'seo', 'brand'],
  'real estate': ['real estate', 'property', 'realty'],
  telecalling: ['telecaller', 'telecalling', 'tele caller', 'bpo', 'call center', 'customer support', 'customer care'],
  design: ['design', 'graphic', 'designer', 'photoshop', 'illustrator', 'ui', 'ux', 'motion', 'animation'],
  engineering: ['engineer', 'engineering', 'civil', 'mechanical', 'electrical', 'mep', 'site engineer'],
  solar: ['solar', 'renewable', 'installation'],
  it: ['it', 'software', 'developer', 'programmer', 'data', 'computer', 'tech'],
  accounts: ['account', 'accountant', 'finance', 'tally', 'billing', 'audit'],
  hr: ['hr', 'human resource', 'recruiter', 'recruitment'],
  operations: ['operations', 'admin', 'back office', 'coordinator'],
  driver: ['driver', 'driving', 'delivery'],
  retail: ['retail', 'cashier', 'store', 'shop', 'supermarket'],
  electrician: ['electrician', 'wiring'],
  plumber: ['plumber', 'plumbing'],
  nursing: ['nurse', 'nursing', 'healthcare', 'medical', 'hospital'],
  teaching: ['teacher', 'teaching', 'tutor', 'faculty', 'trainer'],
  purchase: ['purchase', 'procurement', 'vendor'],
  management: ['manager', 'management', 'project manager', 'team lead'],
};

function jobsSummary() {
  const j = activeJobs();
  if (!j.length) return null;
  const locs = {};
  j.forEach((x) => {
    const l = (x.location || '').split(/[/,]/)[0].trim() || 'various';
    locs[l] = (locs[l] || 0) + 1;
  });
  const locStr = Object.entries(locs)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([l, n]) => `${l} (${n})`)
    .join(', ');
  return { count: j.length, locStr };
}

function findByLocation(text) {
  const j = activeJobs();
  const matches = j.filter((x) => text.includes((x.location || '').split(/[/,]/)[0].trim().toLowerCase()) && (x.location || '').trim());
  // also try common city names present in the query
  const cities = ['bhopal', 'indore', 'jabalpur', 'gwalior', 'ujjain'];
  const city = cities.find((c) => text.includes(c));
  if (city) {
    const inCity = j.filter((x) => (x.location || '').toLowerCase().includes(city));
    return { city, jobs: inCity };
  }
  return matches.length ? { city: null, jobs: matches } : null;
}

function findByField(text) {
  for (const [field, words] of Object.entries(FIELDS)) {
    if (words.some((w) => text.includes(w))) {
      const j = activeJobs().filter((x) => words.some((w) => jobText(x).includes(w)));
      return { field, words, jobs: j };
    }
  }
  return null;
}

function findFreshers() {
  const j = activeJobs().filter((x) => {
    const e = `${x.experience || x.experienceRange || ''}`.toLowerCase();
    return /(^|[^0-9])0/.test(e) || e.includes('fresher') || e.includes('entry') || e === '' || e === '—';
  });
  return j;
}

function jobListReply(jobs, headline) {
  if (!jobs.length) {
    return {
      reply: `${headline}\nI couldn't find a live match right now, but new roles are added regularly. Browse everything or tell me a different role/city.`,
      actions: [A.jobs, A.whatsapp],
    };
  }
  const lines = jobs.slice(0, 5).map((x) => `• ${x.title}${x.company ? ` — ${x.company}` : ''}${x.location ? ` (${x.location})` : ''}`);
  const more = jobs.length > 5 ? `\n…and ${jobs.length - 5} more.` : '';
  return {
    reply: `${headline}\n${lines.join('\n')}${more}`,
    actions: [A.jobs, A.profile],
  };
}

/* ------------------------------------------------------------------ */
/* Knowledge base                                                     */
/* ------------------------------------------------------------------ */

const KB = [
  // ---- About / trust / meta ----
  {
    tag: 'about',
    triggers: ['what is mmti', 'what is this', 'what does this app', 'what does this website', 'about mmti', 'about this', 'what do you do', 'what is mmtijobs', 'kya hai', 'tell me about'],
    reply:
      "MMTI Jobs is a Bhopal-based job portal that connects local jobseekers with real companies hiring right now. 🎯\n\n• Jobseekers: create a free profile, browse verified openings, and apply in one tap.\n• Companies: register and post jobs to reach local talent.\n\nWe focus on genuine, local opportunities — sales, real estate, solar, retail, design, engineering and more.",
    actions: [A.jobs, A.about],
    chips: ['Is it free?', 'How do I apply?', 'What jobs do you have?'],
  },
  {
    tag: 'who_are_you',
    triggers: ['who are you', 'are you a bot', 'are you ai', 'are you a robot', 'are you human', 'are you real person', 'chatbot', 'is this a bot'],
    reply:
      "I'm the MMTI Assistant 🤖 — a smart helper built into the portal. I can answer questions about jobs, applying, resumes, accounts and more, using our live listings. For anything I can't handle, I'll connect you to a real human on WhatsApp.",
    chips: ['What can you do?', 'Talk to a human'],
  },
  {
    tag: 'capabilities',
    triggers: ['what can you do', 'help', 'options', 'how can you help', 'what can you help', 'menu'],
    reply:
      "Here's what I can help with 👇\n• Finding jobs (by role, city, or for freshers)\n• How to apply & create your profile\n• Building a resume\n• Posting a job / registering a company\n• Login & password issues\n• Fees, timings, and contact info\nJust ask in your own words!",
    chips: ['Jobs in Bhopal', 'How do I apply?', 'Build a resume', 'Post a job'],
  },
  {
    tag: 'legit',
    triggers: ['is this real', 'is this legit', 'is this genuine', 'is this fake', 'scam', 'fraud', 'trustworthy', 'can i trust', 'is it safe', 'real jobs'],
    reply:
      "100% genuine. ✅ Every company on MMTI registers with us, and jobs are reviewed before going live. We never ask candidates for money to apply. If any listing ever feels off, tell us on WhatsApp and we'll check it immediately.",
    actions: [A.whatsapp],
  },
  {
    tag: 'privacy',
    triggers: ['is my data safe', 'data privacy', 'privacy', 'my information safe', 'personal data', 'do you sell'],
    reply:
      "Your data stays private. 🔒 We only share your application details with the specific company whose job you apply to — never sold or spammed. Passwords are stored securely (hashed).",
  },

  // ---- How it works / applying ----
  {
    tag: 'apply',
    triggers: ['how do i apply', 'how to apply', 'apply for job', 'applying', 'application process', 'get a job', 'want a job', 'need a job', 'job chahiye', 'how to get job', 'want to apply'],
    reply:
      "Applying takes under 2 minutes 👇\n1. Create a free candidate profile.\n2. Open any job that fits you.\n3. Tap Apply — the company instantly gets your details.\nYou'll also get an email confirmation.",
    actions: [A.jobs, A.profile],
    chips: ['Do I need a resume?', 'Can I apply without experience?'],
  },
  {
    tag: 'no_experience',
    triggers: ['without experience', 'no experience', 'fresher', 'freshers', 'first job', 'no work experience', 'student job', 'entry level', 'college student'],
    reply: () =>
      jobListReply(findFreshers(), '🎓 Yes! Plenty of roles welcome freshers and students. A few open now:'),
    chips: ['How do I apply?', 'Build a resume'],
  },
  {
    tag: 'after_apply',
    triggers: ['after i apply', 'what happens after', 'application status', 'did they see', 'got my application', 'will they call', 'callback', 'response', 'shortlisted', 'selected'],
    reply:
      "After you apply, the company receives your profile and contacts shortlisted candidates directly (call, email, or WhatsApp). Keep your phone handy! You can track roles you've applied to from your dashboard.",
    actions: [A.jobs],
  },
  {
    tag: 'how_many_apply',
    triggers: ['how many jobs can i apply', 'apply to multiple', 'apply many', 'limit on applying', 'how many apply'],
    reply: "As many as you like! Apply to every role that fits you — there's no limit. Just don't apply to the same job twice (we'll remind you if you do).",
    actions: [A.jobs],
  },
  {
    tag: 'eligibility',
    triggers: ['am i eligible', 'eligibility', 'qualification', 'qualifications needed', 'documents', 'age limit', 'which degree', 'do i need degree', 'requirements'],
    reply:
      "Eligibility depends on each role — you'll see the required qualification, experience, and documents on every job's detail page. Many roles accept 12th pass or graduates, and some welcome freshers. Open a job and tap View for its exact requirements.",
    actions: [A.jobs],
  },

  // ---- Profile / resume ----
  {
    tag: 'profile',
    triggers: ['create profile', 'make profile', 'sign up', 'register as candidate', 'candidate account', 'create account', 'make account', 'new account', 'onboarding'],
    reply:
      "Creating your free profile is quick — add your basics, education, experience and skills, and you're ready to apply. It also lets companies find you.",
    actions: [A.profile],
    chips: ['How do I apply?', 'Build a resume'],
  },
  {
    tag: 'resume',
    triggers: ['resume', 'cv', 'biodata', 'resume builder', 'make resume', 'need resume', 'do i need a resume', 'build resume', 'create cv'],
    reply:
      "You can build a clean, ATS-friendly resume right here — free. Pick a template, fill your details, and export a polished PDF. A good resume noticeably boosts your response rate. 📄",
    actions: [A.resume, A.profile],
  },
  {
    tag: 'interview_tips',
    triggers: ['interview tip', 'interview preparation', 'prepare for interview', 'crack interview', 'interview question', 'how to give interview'],
    reply:
      "Quick interview tips 💼\n• Research the company & role first.\n• Be ready to explain your experience with 1–2 real examples.\n• Dress neat, reach 10 mins early.\n• Carry your resume & ID.\n• Ask one thoughtful question at the end.\nWant a strong resume to go with it?",
    actions: [A.resume],
  },
  {
    tag: 'salary_negotiation',
    triggers: ['salary negotiation', 'negotiate salary', 'ask for more salary', 'expected salary', 'salary expectation'],
    reply:
      "For salary talk: know the role's market range, state a confident range (not a single number), and highlight the value you bring. On MMTI, most listings show the salary upfront so you can target the right roles.",
    actions: [A.jobs],
  },

  // ---- Recruiter side ----
  {
    tag: 'post_job',
    triggers: ['post a job', 'post job', 'hire', 'hiring', 'i am recruiter', 'employer', 'need candidate', 'need employee', 'find candidates', 'want to hire', 'list a job', 'add a job'],
    reply:
      "Hiring with us is simple 🚀\n1. Register your company (free).\n2. Post your job with the details.\n3. Our team reviews & activates it.\n4. Applicants land straight in your dashboard, and you get an email for each one.",
    actions: [A.register, A.post],
    chips: ['Is posting free?', 'How do I see applicants?'],
  },
  {
    tag: 'register_company',
    triggers: ['register company', 'company registration', 'company account', 'sign up company', 'create company', 'add company'],
    reply: "Register your company here — it's free and takes a couple of minutes. After that you can post jobs and manage applicants.",
    actions: [A.register],
  },
  {
    tag: 'see_applicants',
    triggers: ['see applicants', 'view applicants', 'who applied', 'applicant list', 'manage applicants', 'candidate list'],
    reply: "Once your job is live, every applicant appears in your Company Dashboard with their contact details — and you get an email the moment someone applies.",
    actions: [A.register],
  },

  // ---- Account issues ----
  {
    tag: 'password',
    triggers: ['password', 'forgot', 'forgot password', 'reset password', 'change password', 'cant login', "can't login", 'lost password', 'password not working', 'unable to login', 'login problem', 'login issue'],
    reply:
      "Easy fix 🔑 — on the login screen tap 'Forgot password?', enter your email, and we'll send you a secure reset link (valid 1 hour). Set a new password and you're back in.",
    actions: [A.reset],
  },
  {
    tag: 'login',
    triggers: ['login', 'log in', 'sign in', 'signin', 'how to login'],
    reply: "Use the Login button at the top — both jobseekers and companies sign in there. Trouble getting in? I can help you reset your password.",
    actions: [A.reset],
  },
  {
    tag: 'update_details',
    triggers: ['change email', 'change number', 'update details', 'edit profile', 'update profile', 'change mobile', 'wrong number', 'update phone'],
    reply: "You can update your details from your profile after logging in. If something's stuck, ping us on WhatsApp and we'll fix it for you.",
    actions: [A.whatsapp],
  },
  {
    tag: 'delete_account',
    triggers: ['delete account', 'remove account', 'close account', 'deactivate'],
    reply: "Want your account removed? Message us on WhatsApp with your registered email and we'll take care of it quickly.",
    actions: [A.whatsapp],
  },

  // ---- Fees / timings / contact / languages ----
  {
    tag: 'fees',
    triggers: ['is it free', 'fees', 'fee', 'price', 'pricing', 'cost', 'charge', 'charges', 'paisa', 'kitna', 'do i have to pay', 'payment', 'money'],
    reply:
      "For jobseekers it's 100% free — creating a profile, building a resume, and applying costs nothing, ever. 💯 For companies, reach out and our team shares posting options.",
    actions: [A.jobs, A.whatsapp],
  },
  {
    tag: 'timings',
    triggers: ['timing', 'timings', 'office hours', 'working hours', 'when are you open', 'kab tak', 'what time'],
    reply: "Our team is available Monday–Saturday, 10:30 AM – 6:00 PM. You can message anytime and we'll reply during those hours.",
    actions: [A.whatsapp],
  },
  {
    tag: 'contact',
    triggers: ['contact', 'phone number', 'call you', 'your number', 'email', 'reach you', 'talk to human', 'talk to someone', 'human', 'agent', 'customer care', 'support', 'helpline', 'contact number'],
    reply: `Here's how to reach our team directly:\n📞 ${PHONES}\n✉️ ${EMAIL}\nOr tap below to chat on WhatsApp — usually the fastest.`,
    actions: [A.whatsapp],
  },
  {
    tag: 'location_office',
    triggers: ['where are you located', 'your office', 'office address', 'address', 'where is mmti'],
    reply: "We're based in Bhopal, Madhya Pradesh, focusing on local hiring. For directions or a visit, message us on WhatsApp.",
    actions: [A.whatsapp],
  },
  {
    tag: 'language',
    triggers: ['hindi', 'hindi me', 'do you speak hindi', 'language', 'english'],
    reply: "Aap Hindi ya English dono me pooch sakte ho 🙂 — I understand both. Bataiye, kaise help karun? (jobs, apply, resume, ya kuch aur?)",
    chips: ['Jobs in Bhopal', 'How do I apply?'],
  },

  // ---- Small talk ----
  {
    tag: 'greeting',
    triggers: ['hi', 'hello', 'hey', 'namaste', 'hii', 'helo', 'good morning', 'good evening', 'hlo'],
    reply: "Hey! 👋 I'm the MMTI Assistant. I can help you find jobs, apply, build a resume, or get in touch. What are you looking for?",
    chips: ['Show me jobs', 'How do I apply?', 'Build a resume'],
  },
  {
    tag: 'thanks',
    triggers: ['thanks', 'thank you', 'thankyou', 'thx', 'ok thanks', 'great', 'awesome', 'nice', 'good', 'helpful'],
    reply: "Anytime! 😊 Anything else I can help you with?",
    chips: ['Show me jobs', 'Talk to a human'],
  },
  {
    tag: 'bye',
    triggers: ['bye', 'goodbye', 'see you', 'tata', 'ok bye'],
    reply: "Take care and best of luck with your job search! 🍀 Come back anytime — the openings update regularly.",
    actions: [A.jobs],
  },
  {
    tag: 'joke',
    triggers: ['joke', 'bored', 'fun', 'entertain'],
    reply: "Why did the resume go to the gym? To get more *fit* for the job. 💪 …okay, back to work — want me to find you some roles?",
    actions: [A.jobs],
  },
  {
    tag: 'creator',
    triggers: ['who made you', 'who created', 'who built', 'developer', 'owner'],
    reply: "I was built for MMTI Jobs to help you 24/7. For anything human, our team is one WhatsApp tap away.",
    actions: [A.whatsapp],
  },
];

/* ------------------------------------------------------------------ */
/* Matching engine                                                    */
/* ------------------------------------------------------------------ */

function normalize(text) {
  return ` ${String(text).toLowerCase().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim()} `;
}

function scoreIntent(t, intent) {
  let score = 0;
  for (const trig of intent.triggers) {
    if (t.includes(` ${trig} `) || t.includes(`${trig} `) || t.includes(` ${trig}`)) {
      // Longer, more specific phrases beat single generic words.
      score += trig.includes(' ') ? trig.length + 6 : trig.length;
    }
  }
  return score;
}

function resolve(intent) {
  const out = typeof intent.reply === 'function' ? intent.reply() : { reply: intent.reply };
  return {
    reply: out.reply,
    actions: out.actions || intent.actions || [],
    chips: out.chips || intent.chips || [],
  };
}

// Public: given user text, return { reply, actions, chips }.
export function getReply(text) {
  const t = normalize(text);

  // 1) Strong intent match from the knowledge base.
  let best = null;
  let bestScore = 0;
  for (const intent of KB) {
    const sc = scoreIntent(t, intent);
    if (sc > bestScore) {
      bestScore = sc;
      best = intent;
    }
  }

  // 2) Live job queries — location & field — get priority when the user is
  //    clearly asking about available jobs, even if a weak generic word matched.
  const asksJobs = /\b(job|jobs|jobss|vacancy|vacancies|opening|openings|work|hiring|role|roles|position|kaam)\b/.test(t);
  const loc = findByLocation(t);
  if (loc && (asksJobs || loc.city)) {
    const where = loc.city ? loc.city.charAt(0).toUpperCase() + loc.city.slice(1) : 'that area';
    return jobListReply(loc.jobs, `📍 Openings in ${where}:`);
  }
  const field = findByField(t);
  if (field && (asksJobs || bestScore < 8)) {
    return jobListReply(field.jobs, `🔎 ${field.field.charAt(0).toUpperCase() + field.field.slice(1)} roles I found:`);
  }

  // 3) "How many jobs / show me jobs / latest jobs" — dynamic summary.
  if (asksJobs && bestScore < 10) {
    const sum = jobsSummary();
    if (sum) {
      return {
        reply: `We currently have ${sum.count} live openings 🎉 — mostly in ${sum.locStr}. Tell me a role or city, or browse them all.`,
        actions: [A.jobs, A.profile],
        chips: ['Jobs for freshers', 'Sales jobs', 'Jobs in Indore'],
      };
    }
  }

  // 4) Knowledge-base answer if the match is solid enough.
  if (best && bestScore >= 3) return resolve(best);

  // 5) Friendly fallback that keeps the conversation going.
  return {
    reply:
      "I want to get this right 🙂 — I can help with finding jobs, applying, resumes, company posting, or account help. Try asking things like \"jobs in Bhopal\", \"how do I apply\", or tap a suggestion below. For anything else, our team is on WhatsApp.",
    actions: [A.whatsapp],
    chips: ['Show me jobs', 'How do I apply?', 'Build a resume', 'Talk to a human'],
  };
}

export const WELCOME = {
  reply: "👋 Hi! I'm the MMTI Assistant. Ask me anything about jobs, applying, resumes, or hiring — I use our live listings to help you.",
  chips: ['What is MMTI?', 'Show me jobs', 'How do I apply?', 'Build a resume'],
};
