import { useState } from "react"
import { Link, useNavigate, useLocation } from "react-router-dom"
import { AnimatePresence, motion } from "framer-motion"
import {
  ArrowUpRight,
  Check,
  Hammer,
  Handshake,
  Languages,
  Mail,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react"


// Put your real contact email between the quotes. While it is empty,
// the Contact tab is hidden so the page never shows made-up details.
const CONTACT_EMAIL = "mtaaworkscorp@gmail.com"
const PATH_BY_VIEW = {
  home: "/",
  about: "/about",
  how: "/howitworks",
  impact: "/why-mtaaworks",
  contact: "/contact",
}

const VIEW_BY_PATH = Object.fromEntries(
  Object.entries(PATH_BY_VIEW).map(([view, path]) => [path, view])
)

const NAV = [
  ["home", "Home"],
  ["about", "About MtaaWorks"],
  ["how", "How it works"],
  ["impact", "Why MtaaWorks"],
  ...(CONTACT_EMAIL ? [["contact", "Contact"]] : []),
]

export default function LandingPage() {
  const navigate = useNavigate()
const { pathname } = useLocation()
const view = VIEW_BY_PATH[pathname] ?? "home"
const setView = (key) => navigate(PATH_BY_VIEW[key])
  return (
    <main className="min-h-screen bg-[#cfe3d3] p-3 md:p-5">
      <section className="relative flex min-h-[calc(100vh-1.5rem)] flex-col overflow-hidden rounded-[28px] bg-[#183f35] md:min-h-[calc(100vh-2.5rem)]">
        <div className="absolute inset-0">
          {/* Put your photo at frontend/public/hero-field.jpg. If it is missing, the green background shows instead. */}
          <img
            src="/hero-field.jpg"
            alt=""
            onError={(e) => {
              e.currentTarget.style.display = "none"
            }}
            className="h-full w-full object-cover object-center opacity-50"
          />
          <div className="absolute inset-0 bg-[linear-gradient(115deg,rgba(8,39,31,.95)_5%,rgba(20,73,56,.78)_45%,rgba(19,52,40,.5)_100%)]" />
        </div>

        <div className="relative flex flex-1 flex-col px-4 pb-6 pt-5 md:px-8 md:pb-10 md:pt-6">
          <nav className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 md:gap-4">
            <div className="flex flex-1 items-center justify-between gap-4 rounded-full bg-[#f7f7f0] px-5 py-3 shadow-sm md:px-7 md:py-4">
              <button
                onClick={() => setView("home")}
                className="flex items-center gap-2"
                aria-label="MtaaWorks home"
              >
                <Hammer className="h-6 w-6 text-[#22734e]" />
                <span className="text-lg font-semibold tracking-tight">
                  <span className="text-[#22734e]">Mtaa</span>
                  <span className="text-[#183f35]">Works</span>
                </span>
              </button>

              <ul className="hidden items-center gap-1 md:flex">
                {NAV.map(([key, label]) => (
                  <li key={key}>
                    <button
                      onClick={() => setView(key)}
                      aria-current={view === key ? "page" : undefined}
                      className={`rounded-full px-4 py-1.5 text-sm transition ${
                        view === key
                          ? "bg-[#e1eee3] font-semibold text-[#183f35]"
                          : "text-[#53645d] hover:text-[#183f35]"
                      }`}
                    >
                      {label}
                    </button>
                  </li>
                ))}
              </ul>

              <Link
                to="/login"
                className="text-sm font-semibold text-[#183f35] transition hover:text-[#22734e]"
              >
                Log in
              </Link>
            </div>

            <button
              onClick={() => navigate("/register")}
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#e8a94d] py-3 pl-5 pr-3 text-sm font-medium text-[#17372d] shadow-sm transition hover:bg-[#f2bd68] md:py-4 md:pl-7 md:pr-4"
            >
              <span className="hidden sm:inline">Join the network</span>
              <span className="sm:hidden">Join</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#17372d] text-[#f5c471]">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </button>
          </nav>

          {/* Section tabs for phones, where the pill above hides them */}
          <ul className="mx-auto mt-3 flex w-full max-w-7xl gap-2 overflow-x-auto md:hidden [scrollbar-width:none]">
            {NAV.map(([key, label]) => (
              <li key={key} className="shrink-0">
                <button
                  onClick={() => setView(key)}
                  aria-current={view === key ? "page" : undefined}
                  className={`rounded-full px-4 py-2 text-sm transition ${
                    view === key
                      ? "bg-[#f7f7f0] font-semibold text-[#183f35]"
                      : "bg-[#f7f7f0]/10 text-[#e4f1dc]"
                  }`}
                >
                  {label}
                </button>
              </li>
            ))}
          </ul>

          <div className="mx-auto mt-12 flex w-full max-w-7xl flex-1 flex-col justify-center md:mt-16">
            <AnimatePresence mode="wait">
              {view === "home" && (
                <HomeView
                  key="home"
                  onExplore={() => setView("how")}
                  onJoinWorker={() => navigate("/register?role=worker")}
                />
              )}
              {view === "about" && <AboutView key="about" />}
              {view === "how" && <HowView key="how" />}
              {view === "impact" && <ImpactView key="impact" />}
              {view === "contact" && CONTACT_EMAIL && <ContactView key="contact" />}
            </AnimatePresence>
          </div>
        </div>
      </section>
    </main>
  )
}

const item = {
  initial: { opacity: 0, y: 18 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
  },
  exit: { opacity: 0, y: -12 },
}

const stagger = {
  animate: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
}

function HomeView({ onExplore, onJoinWorker }) {
  return (
    <motion.div
      variants={stagger}
      initial="initial"
      animate="animate"
      exit="exit"
      className="max-w-4xl"
    >
      <motion.div
        variants={item}
        className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#d6e7d5]/30 bg-[#153d30]/40 px-3 py-1 text-xs text-[#e4f1dc] backdrop-blur"
      >
        <Sparkles className="h-3.5 w-3.5 text-[#f1bb62]" /> A better way to find trusted local work
      </motion.div>

      <motion.h1
        variants={item}
        className="max-w-4xl text-balance text-5xl font-medium leading-[.98] tracking-tight text-[#f7f7f0] drop-shadow-lg sm:text-6xl md:text-7xl lg:text-[86px]"
      >
        Good work lives in the <span className="text-[#eeb15a]">mtaa.</span>
      </motion.h1>

      <motion.p
        variants={item}
        className="mt-6 max-w-2xl text-pretty text-base leading-relaxed text-[#e2eee2] md:text-lg"
      >
        MtaaWorks connects clients with skilled local workers through trusted community
        recommendations and smart, language-friendly matching.
      </motion.p>

      <motion.div variants={item} className="mt-8 flex flex-col items-start gap-3 sm:flex-row">
        <button
          onClick={onExplore}
          className="inline-flex items-center gap-2 rounded-full bg-[#e8a94d] py-3 pl-7 pr-3 text-sm font-medium text-[#17372d] transition hover:bg-[#f2bd68] md:py-4 md:pl-8 md:text-base"
        >
          See how it works
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#17372d] text-[#f5c471]">
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </button>
        <button
          onClick={onJoinWorker}
          className="rounded-full border border-[#e6f0e5]/40 bg-[#f7f7f0]/10 px-7 py-3 text-sm font-medium text-[#f7f7f0] backdrop-blur transition hover:bg-[#f7f7f0]/20 md:py-4 md:text-base"
        >
          I&apos;m looking for work
        </button>
      </motion.div>

      <motion.div variants={item} className="mt-24 flex flex-wrap items-center gap-3 md:mt-40">
        <div className="flex items-center gap-3 rounded-2xl bg-[#08291f]/55 px-3 py-2 pr-5 text-[#f7f7f0] backdrop-blur-md">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e8a94d] text-[#17372d]">
            <Users className="h-4 w-4" />
          </div>
          <p className="text-left text-xs leading-tight md:text-sm">
            Built for local
            <br />
            communities
          </p>
        </div>
        {["Trusted referrals", "Local languages", "Fair opportunities"].map((label) => (
          <span
            key={label}
            className="inline-flex items-center gap-2 rounded-full border border-[#e6f0e5]/30 bg-[#08291f]/35 px-4 py-2 text-sm text-[#f7f7f0] backdrop-blur-md"
          >
            <Check className="h-4 w-4 text-[#e8a94d]" />
            {label}
          </span>
        ))}
      </motion.div>
    </motion.div>
  )
}

function AboutView() {
  const cards = [
    [Handshake, "Community first", "Trust signals start with the people and places you already know."],
    [Languages, "Made for how we speak", "Match jobs and skills across English, Kiswahili, and Sheng."],
    [ShieldCheck, "A fairer starting line", "New workers can build reputation from their first successful job."],
  ]

  return (
    <motion.div
      variants={stagger}
      initial="initial"
      animate="animate"
      exit="exit"
      className="grid gap-10 md:grid-cols-2 md:items-center"
    >
      <div>
        <motion.span
          variants={item}
          className="inline-flex rounded-full border border-[#e6f0e5]/30 bg-[#08291f]/35 px-3 py-1 text-xs text-[#e4f1dc]"
        >
          About MtaaWorks
        </motion.span>
        <motion.h2
          variants={item}
          className="mt-5 max-w-xl text-balance text-4xl font-medium leading-[1.02] tracking-tight text-[#f7f7f0] md:text-6xl"
        >
          Making local talent easier to see, trust, and hire.
        </motion.h2>
        <motion.p
          variants={item}
          className="mt-5 max-w-lg leading-relaxed text-[#e2eee2] md:text-lg"
        >
          MtaaWorks is a community-centred digital marketplace for Kenya&apos;s informal labour
          market. We help skilled people turn everyday referrals into visible, credible
          opportunities.
        </motion.p>
      </div>

      <motion.div variants={stagger} className="space-y-3">
        {cards.map(([Icon, title, desc]) => (
          <motion.div
            variants={item}
            key={title}
            className="rounded-2xl border border-[#e6f0e5]/20 bg-[#f7f7f0]/10 p-5 backdrop-blur-md"
          >
            <Icon className="h-5 w-5 text-[#e8a94d]" />
            <div className="mt-3 text-lg font-semibold text-[#f7f7f0]">{title}</div>
            <p className="mt-1 text-sm leading-relaxed text-[#d6e7d5]">{desc}</p>
          </motion.div>
        ))}
      </motion.div>
    </motion.div>
  )
}

function HowView() {
  const cards = [
    [Users, "Create your profile", "Showcase your skills, services, location, and the work you are proud of."],
    [Sparkles, "Get a smart match", "Describe what you need in the language you are comfortable using."],
    [Handshake, "Work with confidence", "Use community trust and transparent feedback to choose the right fit."],
  ]

  return (
    <motion.div variants={stagger} initial="initial" animate="animate" exit="exit">
      <motion.div variants={item} className="text-center">
        <h2 className="mx-auto max-w-3xl text-balance text-4xl font-medium tracking-tight text-[#f7f7f0] md:text-6xl">
          From “I know someone” to <span className="text-[#eeb15a]">“booked.”</span>
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-[#e2eee2] md:text-lg">
          A simple marketplace designed around the way local work actually happens.
        </p>
      </motion.div>

      <motion.div variants={stagger} className="mt-10 grid gap-4 md:grid-cols-3">
        {cards.map(([Icon, title, desc], i) => (
          <motion.div
            variants={item}
            key={title}
            className="rounded-2xl border border-[#e6f0e5]/20 bg-[#f7f7f0]/10 p-6 backdrop-blur-md"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#e8a94d] text-[#17372d]">
              <Icon className="h-5 w-5" />
            </div>
            <div className="mt-5 text-sm font-medium text-[#e8a94d]">0{i + 1}</div>
            <div className="mt-1 text-xl font-semibold text-[#f7f7f0]">{title}</div>
            <p className="mt-2 text-sm leading-relaxed text-[#d6e7d5]">{desc}</p>
          </motion.div>
        ))}
      </motion.div>
    </motion.div>
  )
}

function ImpactView() {
  const stats = [
    ["3", "languages supported"],
    ["Vouched", "trust from your own community"],
    ["Smart", "job matching in your own words"],
    ["PWA", "installs on any phone"],
  ]

  return (
    <motion.div
      variants={stagger}
      initial="initial"
      animate="animate"
      exit="exit"
      className="grid gap-8 md:grid-cols-[1.1fr_.9fr] md:items-end"
    >
      <div>
        <motion.span
          variants={item}
          className="text-sm font-medium uppercase tracking-[.2em] text-[#e8a94d]"
        >
          Why it matters
        </motion.span>
        <motion.h2
          variants={item}
          className="mt-5 max-w-2xl text-balance text-4xl font-medium leading-[1.02] tracking-tight text-[#f7f7f0] md:text-6xl"
        >
          More visibility for workers. Better choices for clients.
        </motion.h2>
        <motion.p variants={item} className="mt-5 max-w-xl text-[#e2eee2] md:text-lg">
          MtaaWorks addresses the trust and language gaps that keep talented people hidden and
          clients uncertain.
        </motion.p>
      </div>

      <motion.div variants={stagger} className="grid grid-cols-2 gap-3">
        {stats.map(([value, label]) => (
          <motion.div
            variants={item}
            key={label}
            className="rounded-2xl border border-[#e6f0e5]/20 bg-[#f7f7f0]/10 p-5 backdrop-blur-md"
          >
            <div className="text-3xl font-semibold text-[#eeb15a]">{value}</div>
            <div className="mt-2 text-sm text-[#d6e7d5]">{label}</div>
          </motion.div>
        ))}
      </motion.div>
    </motion.div>
  )
}

function ContactView() {
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [message, setMessage] = useState("")

  // Opens the visitor's own email app with the message filled in.
  function handleSubmit(e) {
    e.preventDefault()
    const subject = encodeURIComponent(`MtaaWorks message from ${name || "a visitor"}`)
    const body = encodeURIComponent(`${message}\n\nFrom: ${name} <${email}>`)
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`
  }

  return (
    <motion.div
      variants={stagger}
      initial="initial"
      animate="animate"
      exit="exit"
      className="grid gap-8 md:grid-cols-2"
    >
      <div>
        <motion.h2
          variants={item}
          className="text-4xl font-medium tracking-tight text-[#f7f7f0] md:text-6xl"
        >
          Let&apos;s build stronger local work networks.
        </motion.h2>
        <motion.p variants={item} className="mt-4 max-w-md text-[#e2eee2] md:text-lg">
          Questions, partnership ideas or feedback? Send us a message and we will get back to you.
        </motion.p>
        <motion.div
          variants={item}
          className="mt-8 flex items-center gap-3 rounded-2xl border border-[#e6f0e5]/20 bg-[#f7f7f0]/10 px-4 py-3 text-[#f7f7f0] backdrop-blur-md"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e8a94d] text-[#17372d]">
            <Mail className="h-4 w-4" />
          </span>
          <span className="text-sm md:text-base">{CONTACT_EMAIL}</span>
        </motion.div>
      </div>

      <motion.form
        variants={item}
        onSubmit={handleSubmit}
        className="space-y-3 rounded-2xl border border-[#e6f0e5]/20 bg-[#f7f7f0]/10 p-6 backdrop-blur-md"
      >
        <Field label="Name" placeholder="Your name" value={name} onChange={setName} />
        <Field
          label="Email"
          type="email"
          placeholder="you@example.com"
          value={email}
          onChange={setEmail}
        />
        <div>
          <label
            htmlFor="contact-message"
            className="mb-1.5 block text-xs font-medium text-[#e4f1dc]"
          >
            How can we help?
          </label>
          <textarea
            id="contact-message"
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell us what brings you here..."
            className="w-full resize-none rounded-xl border border-[#e6f0e5]/20 bg-[#08291f]/30 px-4 py-3 text-sm text-white outline-none placeholder:text-white/50 focus:border-[#e8a94d]"
          />
        </div>
        <button
          type="submit"
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#e8a94d] py-3 text-sm font-medium text-[#17372d] transition hover:bg-[#f2bd68]"
        >
          Send message
          <ArrowUpRight className="h-4 w-4" />
        </button>
      </motion.form>
    </motion.div>
  )
}

function Field({ label, type = "text", placeholder, value, onChange }) {
  const id = `contact-${label.toLowerCase()}`

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-[#e4f1dc]">
        {label}
      </label>
      <input
        id={id}
        type={type}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-[#e6f0e5]/20 bg-[#08291f]/30 px-4 py-3 text-sm text-white outline-none placeholder:text-white/50 focus:border-[#e8a94d]"
      />
    </div>
  )
}
