// ------------------------------------------------------------
// Default content. Education, skills, projects and the resume you change in
// owner mode are saved by the backend and shown instead of these defaults
// (use "Reset to original" in owner mode to come back to what is written here).
// Everything else on the site (name, pitch, about text, links) is edited here.
// ------------------------------------------------------------
const DATA = {
  name: 'Mohd Rizwaan Saifi',
  brand: 'Rizwaan Saifi', // shown in the navbar
  heroText: 'Rizwaan', // the big particle text on Home and the wordmark in Contact
  initials: 'RS', // shown if /photo.jpg is missing
  role: 'Aspiring Data Analyst & Data Scientist',
  pitch:
    'AI/ML student who turns data into insight and builds end-to-end NLP and full-stack apps with the FARM stack (FastAPI, React, MongoDB).',
  focus: ['Data Analytics', 'ML · DL · NLP', 'Full-Stack (FARM)'],
  photo: '/photo.jpg',
  resume: '/resume.pdf',

  aboutHeading: 'Turning data into insight, and ideas into working products',
  aboutQuote: 'Learn deeply, build end to end, and let the data guide the decisions.',
  about: [
    'I am an AI/ML postgraduate student working towards a career in data analytics and data science. I am pursuing a Certificate Program in Artificial Intelligence and Machine Learning at IIT Dharwad and an MCA at IGNOU, building on a Bachelor’s degree in Mathematics.',
    'Alongside data work, I build full-stack products with the FARM stack: FastAPI, React and MongoDB. My Smart ATS project joins an NLP pipeline to a responsive React dashboard, and I enjoy taking an idea from raw data all the way to a working interface.',
  ],

  education: [
    {
      title: 'Certificate Program in Artificial Intelligence and Machine Learning',
      place: 'Indian Institute of Technology Dharwad (IIT Dharwad), Dharwad, Karnataka',
      period: '2026 – 2027 (Pursuing)',
    },
    {
      title: 'Master of Computer Applications (MCA)',
      place: 'Indira Gandhi National Open University',
      period: 'Expected Dec 2026',
    },
    {
      title: 'Bachelor of Arts in Mathematics',
      place: 'M.B. Govt. P.G. College, Haldwani, Uttarakhand',
      period: 'Graduated June 2024',
    },
  ],

  skills: {
    Languages: ['Python', 'Data Structures & Algorithms'],
    'Data Science & AI': ['Machine Learning', 'Deep Learning', 'NLP', 'Pandas', 'NumPy'],
    'Full-Stack (FARM)': [
      'FastAPI',
      'React.js',
      'MongoDB',
      'Node.js',
      'REST API',
      'Tailwind CSS',
      'Responsive Web Design',
    ],
    Tools: ['Git', 'Ubuntu'],
  },

  projectsHeading: 'Things I have built while learning',
  projectsIntro:
    'End-to-end projects across NLP, data pipelines and full-stack development.',
  vlogHeading: 'My vlog & journal',
  vlogIntro:
    'Moments, photos, stories and thoughts from what I am building and learning.',
  // Leave live/github as '' to hide that link on the card.
  projects: [
    {
      title: 'Smart ATS',
      tag: 'NLP · Full-stack',
      icon: 'chart',
      summary: 'An NLP-based resume analyzer that ranks resumes against a job description.',
      problem:
        'Screening resumes by hand is slow. This scores each resume against a job description and shows the skill gaps.',
      stack: ['Python', 'FastAPI', 'React.js', 'Tailwind CSS', 'Pandas', 'NumPy'],
      learned:
        'Building a PDF text extraction and cleaning pipeline, TF-IDF and cosine similarity scoring, and async FastAPI endpoints behind a React dashboard.',
      live: '',
      github: 'https://github.com/Rizwaan-saifi',
    },
    {
      title: 'Personal Developer Portfolio',
      tag: 'Frontend',
      icon: 'layout',
      summary: 'A mobile-first, responsive portfolio that showcases my projects and skills.',
      problem:
        'I needed one fast place to show my full-stack projects and technical skills on any device.',
      stack: ['React.js', 'Tailwind CSS'],
      learned:
        'Structuring reusable React components and utility-first styling for fast load times and cross-browser compatibility.',
      live: '',
      github: 'https://github.com/Rizwaan-saifi',
    },
  ],

  contact: {
    email: 'rizwaansaifi.hld@gmail.com',
    linkedin: 'https://www.linkedin.com/in/m-rizwaan-87ab26267/',
    github: 'https://github.com/Rizwaan-saifi',
    x: 'https://x.com/Rizwaan_Dev',
    // Makes the Contact form deliver messages to your inbox.
    // Get a free key at https://web3forms.com (enter your email, the key is mailed to you)
    // and paste it here. This key is meant to be public. While it is '', the form
    // just opens the visitor's email app instead.
    formAccessKey: 'db48aaf2-f032-4351-813d-ed039f7381e0',
  },
}

export default DATA
