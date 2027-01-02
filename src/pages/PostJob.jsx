// src/pages/PostJob.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "../components/toast";

// =========================
// JOB TITLES MASTER LIST (MP/India + global)
// =========================
const RAW_JOB_TITLES = [
  // --- Tech / IT ---
  "Software Engineer", "Frontend Developer", "Backend Developer", "Full Stack Developer",
  "Mobile App Developer", "Android Developer", "iOS Developer", "React Developer",
  "Node.js Developer", "Python Developer", "Java Developer", "PHP Developer",
  "WordPress Developer", "DevOps Engineer", "Cloud Engineer", "AWS Engineer",
  "Data Analyst", "Data Scientist", "Data Engineer", "Machine Learning Engineer",
  "AI Engineer", "Database Administrator", "System Administrator", "Network Engineer",
  "QA Engineer", "Manual Tester", "Automation Tester", "Cybersecurity Analyst",
  "IT Support", "Computer Operator", "Hardware Technician", "Web Designer",
  "UI Designer", "UX Designer", "UI/UX Designer", "Graphic Designer",
  "Product Manager", "Project Manager", "Scrum Master", "Tech Lead",
  "CTO", "Technical Writer", "Game Developer", "Blockchain Developer",

  // --- Office / Admin / Clerical ---
  "Receptionist", "Office Assistant", "Office Boy", "Peon",
  "Clerk", "Junior Clerk", "Senior Clerk", "Data Entry Operator",
  "Back Office Executive", "Front Office Executive", "Admin Executive",
  "Personal Assistant", "Executive Assistant", "Secretary", "Office Manager",
  "Document Controller", "Mail Room Clerk",

  // --- Finance / Accounts ---
  "Accountant", "Junior Accountant", "Senior Accountant", "Accounts Manager",
  "Tally Operator", "GST Executive", "Tax Consultant", "Chartered Accountant (CA)",
  "Cost Accountant (CMA)", "Company Secretary (CS)", "Auditor", "Internal Auditor",
  "Finance Manager", "Financial Analyst", "Investment Banker", "Cashier",
  "Bank Teller", "Loan Officer", "Bank PO", "Bank Clerk", "Insurance Agent",
  "Insurance Advisor", "Bookkeeper", "Billing Executive", "Payroll Executive",

  // --- Sales / Marketing / BD ---
  "Sales Executive", "Field Sales Executive", "Telecaller", "Telesales Executive",
  "Inside Sales Executive", "Business Development Executive (BDE)",
  "Business Development Manager (BDM)", "Sales Manager", "Area Sales Manager",
  "Regional Sales Manager", "Marketing Executive", "Marketing Manager",
  "Digital Marketing Executive", "SEO Executive", "Social Media Manager",
  "Content Writer", "Copywriter", "Brand Manager", "Market Research Analyst",
  "PR Executive", "Event Manager", "Salesman", "Counter Salesman",
  "Showroom Sales Executive", "Real Estate Agent", "Property Consultant",

  // --- Healthcare / Medical ---
  "Doctor (MBBS)", "Specialist Doctor", "Dentist", "Surgeon",
  "Nurse", "ANM Nurse", "GNM Nurse", "Staff Nurse", "Ward Boy",
  "Pharmacist", "Medical Representative (MR)", "Lab Technician",
  "Radiologist", "X-Ray Technician", "Physiotherapist", "Dietician",
  "Optometrist", "Ayurvedic Doctor", "Homeopathic Doctor", "Veterinarian",
  "Hospital Administrator", "Medical Coder", "Compounder", "ASHA Worker",
  "Anganwadi Worker", "Caregiver", "Home Nurse",

  // --- Education / Teaching ---
  "Primary School Teacher", "Secondary School Teacher", "PGT Teacher", "TGT Teacher",
  "Principal", "Vice Principal", "Lecturer", "Professor", "Assistant Professor",
  "Tuition Teacher", "Home Tutor", "Online Tutor", "Coaching Teacher",
  "English Teacher", "Hindi Teacher", "Maths Teacher", "Science Teacher",
  "Computer Teacher", "Music Teacher", "Dance Teacher", "Art Teacher",
  "Yoga Instructor", "Sports Coach", "Librarian", "School Counsellor",
  "Special Educator", "Preschool Teacher", "Daycare Assistant",

  // --- Hospitality / Hotel / Restaurant ---
  "Chef", "Head Chef", "Sous Chef", "Cook", "Tandoor Cook", "Chinese Cook",
  "South Indian Cook", "Punjabi Cook", "Continental Cook", "Pizza Maker",
  "Baker", "Pastry Chef", "Kitchen Helper", "Dishwasher", "Steward",
  "Waiter", "Captain", "Bartender", "Barista", "Hotel Manager",
  "Front Office Manager", "Housekeeping Supervisor", "Room Boy",
  "Housekeeping Staff", "Laundry Attendant", "Restaurant Manager",
  "Banquet Manager", "Catering Manager", "Banquet Hall Staff", "Hotel Receptionist",

  // --- Skilled Trades ---
  "Electrician", "Plumber", "Carpenter", "Mason", "Painter (Building)",
  "Welder", "Fitter", "Mechanic", "Bike Mechanic", "Car Mechanic",
  "AC Technician", "Refrigerator Technician", "Washing Machine Technician",
  "RO Technician", "Mobile Repair Technician", "Laptop Repair Technician",
  "TV Repair Technician", "CCTV Technician", "Solar Technician",
  "Lift Technician", "HVAC Technician", "Tile Worker", "POP Worker",
  "Glass Fitter", "Aluminium Fabricator", "Iron Welder", "Pipe Fitter",

  // --- Driving / Transport / Logistics ---
  "Driver", "Personal Driver", "Taxi Driver", "Truck Driver", "Bus Driver",
  "Auto Driver", "Delivery Boy", "Delivery Executive", "Zomato Delivery",
  "Swiggy Delivery", "Amazon Delivery", "Flipkart Delivery", "Courier Boy",
  "Bike Rider", "Tempo Driver", "Crane Operator", "JCB Operator",
  "Forklift Operator", "Tractor Driver", "Loader", "Helper (Loading/Unloading)",

  // --- Warehouse / Manufacturing / Factory ---
  "Warehouse Manager", "Warehouse Supervisor", "Warehouse Executive",
  "Store Keeper", "Inventory Manager", "Packing Helper", "Packer",
  "Factory Worker", "Machine Operator", "Production Supervisor",
  "Quality Control Inspector", "Maintenance Engineer", "Production Manager",
  "Mechanical Engineer", "Electrical Engineer", "Civil Engineer",
  "Chemical Engineer", "Industrial Engineer", "Site Engineer", "Site Supervisor",
  "Foreman", "Operator", "Helper (Factory)", "Labourer", "Mazdoor",

  // --- Retail / Shop ---
  "Shop Salesman", "Kirana Shop Helper", "Cashier (Shop)", "Store Manager",
  "Retail Sales Executive", "Mall Sales Staff", "Stock Boy", "Visual Merchandiser",
  "Sales Girl", "Counter Boy", "Garment Shop Salesman", "Jewellery Shop Salesman",
  "Mobile Shop Salesman", "Medical Shop Helper", "Petrol Pump Attendant",

  // --- Beauty / Wellness / Personal Care ---
  "Beautician", "Hair Stylist", "Barber", "Nail Technician", "Makeup Artist",
  "Spa Therapist", "Massage Therapist", "Salon Manager", "Mehendi Artist",
  "Bridal Makeup Artist", "Pedicurist", "Manicurist",

  // --- Security / Domestic ---
  "Security Guard", "Watchman", "Bouncer", "Gunman", "Security Supervisor",
  "Maid", "House Maid", "Cook (Home)", "Babysitter", "Nanny", "Gardener (Mali)",
  "Driver (Home)", "Caretaker", "Dhobi", "Sweeper",

  // --- Creative / Media ---
  "Photographer", "Wedding Photographer", "Videographer", "Video Editor",
  "Cinematographer", "DOP", "Sound Engineer", "Music Producer",
  "Journalist", "Reporter", "News Anchor", "Sub Editor", "Editor",
  "Voice Artist", "Animator", "3D Artist", "Illustrator", "Cartoonist",
  "DJ", "Event Photographer", "Drone Operator",

  // --- Government / Govt Exam roles ---
  "Constable", "Sub-Inspector", "Patwari", "Panchayat Secretary",
  "Gram Sevak", "Postman", "Railway TTE", "Railway Loco Pilot",
  "Forest Guard", "Excise Inspector", "Income Tax Inspector",

  // --- HR / Operations / Other Corporate ---
  "HR Executive", "HR Manager", "HR Recruiter", "Talent Acquisition Specialist",
  "Operations Manager", "Operations Executive", "Customer Support Executive",
  "Customer Service Representative (CSR)", "BPO Executive", "Call Center Executive",
  "Process Associate", "Team Leader", "Floor Manager", "Quality Analyst",
  "Trainer", "Training Manager", "Business Analyst",

  // --- Legal ---
  "Lawyer", "Junior Lawyer", "Advocate", "Legal Advisor", "Legal Assistant",
  "Notary", "Paralegal",

  // --- Agriculture / Rural ---
  "Farm Worker", "Dairy Worker", "Poultry Farm Worker", "Tractor Operator",
  "Agriculture Supervisor", "Veterinary Assistant", "Fishery Worker",

  // --- Misc / Local ---
  "Tailor", "Master Tailor", "Embroidery Worker", "Cobbler", "Dhaba Cook",
  "Tea Stall Helper", "Pan Shop Helper", "Newspaper Delivery", "Milk Delivery Boy",
  "Sweet Shop Helper", "Halwai", "Pandit / Priest", "Astrologer",
  "Event Decorator", "Tent House Worker", "Caterer", "Wedding Planner",
  "Real Estate Broker", "Property Caretaker",

  // --- NEW BATCH (client added) ---
  "Administrative Assistant", "Apprentice", "Chemistry", "Customer Support Technician",
  "Cyber", "Data Entry Executive", "Delivery Driver", "Dental Assistant",
  "Engineering", "Field Sales", "Finance", "Fishery Biologist",
  "General Natural Resources Management", "General Physical Science",
  "Health Physics", "Human Resources", "HVAC", "Listing Executive",
  "Logistics Coordinator", "Mathematics", "Medical/Dental/Public Health",
  "Network Engineer", "Nurse/Compounder", "Operations", "Physics",
  "Recruiter", "Retail/Counter Sales", "Sales", "Social Science",
  "Teacher/Tutor", "Warehouse/Logistics",

  // --- Other ---
  "Other"
];

// Deduplicate case-insensitively, then sort A→Z with "Other" pinned last
const JOB_TITLES = RAW_JOB_TITLES
  .filter((t, i, arr) => arr.findIndex(x => x.toLowerCase() === t.toLowerCase()) === i)
  .sort((a, b) => {
    if (a === "Other") return 1;
    if (b === "Other") return -1;
    return a.localeCompare(b);
  });

// =========================
// QUALIFICATIONS MASTER LIST (India + global)
// =========================
const RAW_QUALIFICATIONS = [
  // 10/12
  "10th Pass", "12th Pass (Science)", "12th Pass (Commerce)", "12th Pass (Arts)",
  "Diploma", "ITI",
  // Engineering UG
  "B.Tech", "B.E.", "B.Tech (CSE)", "B.Tech (IT)", "B.Tech (ECE)", "B.Tech (EE)",
  "B.Tech (Mechanical)", "B.Tech (Civil)", "B.Tech (Chemical)",
  // Engineering PG
  "M.Tech", "M.E.", "M.Tech (CSE)", "M.Tech (Data Science)", "M.Tech (AI/ML)",
  // CS / IT
  "BCA", "MCA", "B.Sc IT", "M.Sc IT", "B.Sc CS", "M.Sc CS",
  // Science
  "B.Sc", "M.Sc", "B.Sc (Physics)", "B.Sc (Chemistry)", "B.Sc (Maths)",
  "B.Sc (Biology)", "B.Sc (Biotech)", "B.Sc (Nursing)",
  // Commerce / Mgmt
  "B.Com", "M.Com", "BBA", "MBA", "MBA (Finance)", "MBA (Marketing)", "MBA (HR)",
  "MBA (Operations)", "PGDM",
  // Arts / Humanities
  "B.A.", "M.A.", "B.A. (Economics)", "B.A. (English)", "B.A. (History)",
  "B.A. (Political Science)", "B.A. (Psychology)", "BJMC", "MJMC",
  // Law
  "LLB", "LLM", "BA LLB",
  // Medical
  "MBBS", "MD", "MS", "BDS", "MDS", "BAMS", "BHMS", "BUMS", "B.Pharm", "M.Pharm",
  "B.PT", "M.PT", "BPT (Physiotherapy)",
  // Education
  "B.Ed", "M.Ed", "D.El.Ed", "NTT",
  // Design / Architecture
  "B.Des", "M.Des", "B.Arch", "M.Arch",
  // Vocational / Misc
  "Hotel Management", "Aviation Diploma", "Fashion Design",
  // International
  "Bachelor's Degree", "Master's Degree", "PhD", "Postdoc", "MPhil",
  "Associate Degree", "High School Diploma", "GED",
  // Catch-all
  "Any Graduate", "Any Post Graduate", "No formal qualification required",
  "Other"
];

const QUALIFICATIONS = RAW_QUALIFICATIONS
  .filter((t, i, arr) => arr.findIndex(x => x.toLowerCase() === t.toLowerCase()) === i)
  .sort((a, b) => {
    if (a === "Other") return 1;
    if (b === "Other") return -1;
    return a.localeCompare(b);
  });

// =========================
// REUSABLE SEARCHABLE COMBOBOX
// =========================
function SearchableCombo({ value, onChange, options, fieldName, disabled, placeholder, storageKey }) {
  const [search, setSearch] = useState(value || "");
  const [open, setOpen] = useState(false);

  // Merge defaults + custom from localStorage (so client-added titles persist)
  const allOptions = useMemo(() => {
    let custom = [];
    if (storageKey) {
      try { custom = JSON.parse(localStorage.getItem(storageKey)) || []; } catch {}
    }
    const base = options.filter(t => t !== "Other");
    const merged = [...new Set([...base, ...custom])]
      .sort((a, b) => a.localeCompare(b));
    return [...merged, "Other"];
  }, [open, options, storageKey]);

  useEffect(() => { setSearch(value || ""); }, [value]);

  const filtered = useMemo(() => {
    if (!search) return allOptions;
    const s = search.toLowerCase();
    return allOptions.filter(t => t.toLowerCase().includes(s));
  }, [search, allOptions]);

  const handleSelect = (item) => {
    setSearch(item);
    setOpen(false);
    onChange({ target: { name: fieldName, value: item } });
  };

  return (
    <div style={{ position: "relative" }}>
      <input
        type="text"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setOpen(true);
          // Live-update parent state so user can also type a custom value freely
          onChange({ target: { name: fieldName, value: e.target.value } });
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 180)}
        placeholder={placeholder || "Type to search..."}
        disabled={disabled}
        className="input-field"
        autoComplete="off"
      />
      {open && filtered.length > 0 && (
        <div style={{
          position: "absolute", top: "100%", left: 0, right: 0,
          background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8,
          maxHeight: 260, overflowY: "auto", zIndex: 50, marginTop: 4,
          boxShadow: "0 6px 24px rgba(0,0,0,0.08)"
        }}>
          {filtered.slice(0, 80).map(t => (
            <div
              key={t}
              onMouseDown={() => handleSelect(t)}
              style={{
                padding: "10px 14px", cursor: "pointer", fontSize: 14,
                borderBottom: "1px solid #f3f4f6"
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = "#f9fafb"}
              onMouseLeave={(e) => e.currentTarget.style.background = "#fff"}
            >
              {t}
            </div>
          ))}
          {filtered.length > 80 && (
            <div style={{ padding: "8px 14px", fontSize: 12, color: "#9ca3af", textAlign: "center" }}>
              Showing first 80 — keep typing to narrow down
            </div>
          )}
        </div>
      )}
      {open && filtered.length === 0 && (
        <div style={{
          position: "absolute", top: "100%", left: 0, right: 0,
          background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8,
          padding: "12px 14px", marginTop: 4, fontSize: 14, color: "#6b7280",
          boxShadow: "0 6px 24px rgba(0,0,0,0.08)", zIndex: 50
        }}>
          No matches — type your custom value and continue
        </div>
      )}
    </div>
  );
}

export default function PostJob() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get("editId");
  const isEditMode = !!editId;

  // who's here?
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("currentUser")) || null; } catch { return null; }
  });

  useEffect(() => {
    const read = () => {
      try { setUser(JSON.parse(localStorage.getItem("currentUser")) || null); } catch {}
    };
    window.addEventListener("authChanged", read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener("authChanged", read);
      window.removeEventListener("storage", read);
    };
  }, []);

  const canPost = useMemo(() => !!user && user.userType === "recruiter", [user]);

  const [form, setForm] = useState({
    jobTitle: "Software Engineer",
    customJobTitle: "",     // kept for backward compatibility
    jobType: "Full-time",
    qualification: "B.Tech",
    customQualification: "", // kept for backward compatibility
    location: "",
    salaryMin: "",
    salaryMax: "",
    hiringProcess: [],
    passFrom: "",
    passTo: "",
    expFrom: "",
    expTo: "",
    cgpa: "",
    gender: "Any",
    description: "",
    numberOfOpenings: "",
    activeUntil: "",        // 🔥 NEW: date until which job is active
  });

  // 🔥 Pre-fill form when editing an existing job
  useEffect(() => {
    if (!editId) return;
    try {
      const jobs = JSON.parse(localStorage.getItem("jobs")) || [];
      const job = jobs.find((j) => String(j.id) === String(editId));
      if (!job) return;

      const parseRange = (str) => {
        if (!str) return ["", ""];
        const parts = String(str).split("-").map(s => s.trim());
        return [parts[0] || "", parts[1] || ""];
      };
      const [salMin, salMaxRaw] = parseRange((job.salary || "").replace(/LPA/i, ""));
      const salMax = (salMaxRaw || "").trim();
      const [passFrom, passTo] = parseRange(job.passingYearRange);
      const [expFrom, expTo] = parseRange(job.experienceRange);

      setForm({
        jobTitle: job.title || "Software Engineer",
        customJobTitle: "",
        jobType: job.jobType || "Full-time",
        qualification: job.qualification || "B.Tech",
        customQualification: "",
        location: job.location || "",
        salaryMin: salMin || "",
        salaryMax: salMax || "",
        hiringProcess: Array.isArray(job.hiringProcess) ? job.hiringProcess : [],
        passFrom: passFrom || "",
        passTo: passTo || "",
        expFrom: expFrom || "",
        expTo: expTo || "",
        cgpa: job.cgpa || "",
        gender: job.gender || "Any",
        description: job.description || "",
        numberOfOpenings: job.numberOfOpenings || "",
        activeUntil: job.activeUntil || "",
      });
    } catch (err) {
      console.error("Failed to load job for editing:", err);
    }
  }, [editId]);

  const [errors, setErrors] = useState({});
  const [showSuccess, setShowSuccess] = useState(false);

  // Inline login modal
  const [showLogin, setShowLogin] = useState(false);
  const [login, setLogin] = useState({ email: "", password: "" });
  const [loginErr, setLoginErr] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [submitBusy, setSubmitBusy] = useState(false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (type === "checkbox") {
      let updated = [...form.hiringProcess];
      if (checked) updated.push(value);
      else updated = updated.filter((v) => v !== value);
      setForm({ ...form, hiringProcess: updated });
    } else {
      setForm({ ...form, [name]: value });
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!form.jobTitle || !form.jobTitle.trim()) newErrors.jobTitle = "Job title is required";
    if (!form.qualification || !form.qualification.trim()) newErrors.qualification = "Qualification is required";
    if (!form.location.trim()) newErrors.location = "Location is required";
    if (!form.salaryMin || form.salaryMin <= 0) newErrors.salaryMin = "Enter valid minimum salary";
    if (!form.salaryMax || form.salaryMax <= 0 || parseFloat(form.salaryMax) < parseFloat(form.salaryMin))
      newErrors.salaryMax = "Max salary should be >= min salary";
    if (!form.passFrom) newErrors.passFrom = "Passing year from required";
    if (!form.passTo || parseInt(form.passTo) < parseInt(form.passFrom)) newErrors.passTo = "Enter valid passing year";
    if (!form.expFrom) newErrors.expFrom = "Experience from required";
    if (!form.expTo || parseFloat(form.expTo) < parseFloat(form.expFrom)) newErrors.expTo = "Enter valid experience";
    if (!form.description.trim()) newErrors.description = "Description required";
    if (!form.numberOfOpenings || form.numberOfOpenings <= 0)
      newErrors.numberOfOpenings = "Enter valid number of openings";

    // activeUntil: optional, but if given must be in future
    if (form.activeUntil) {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const chosen = new Date(form.activeUntil);
      if (isNaN(chosen.getTime())) newErrors.activeUntil = "Invalid date";
      else if (chosen < today) newErrors.activeUntil = "Date must be today or later";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Resolve final title: prefer typed value; if user picked "Other", use customJobTitle (backward compat)
  const resolveTitle = () => {
    if (form.jobTitle === "Other" && form.customJobTitle.trim()) {
      return form.customJobTitle.trim();
    }
    return (form.jobTitle || "").trim();
  };

  const resolveQualification = () => {
    if (form.qualification === "other" && form.customQualification.trim()) {
      return form.customQualification.trim();
    }
    if (form.qualification === "Other" && form.customQualification.trim()) {
      return form.customQualification.trim();
    }
    return (form.qualification || "").trim();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canPost) return;
    if (!validate()) return;

    const title = resolveTitle();
    const qualification = resolveQualification();

    // Persist custom job title for future suggestions if it's not in default list
    if (title) {
      try {
        const isInDefaults = JOB_TITLES.some(t => t.toLowerCase() === title.toLowerCase());
        if (!isInDefaults) {
          const existingTitles = JSON.parse(localStorage.getItem("customJobTitles")) || [];
          const normalized = title.charAt(0).toUpperCase() + title.slice(1);
          const alreadyExists = existingTitles.some(t => t.toLowerCase() === normalized.toLowerCase());
          if (!alreadyExists) {
            existingTitles.push(normalized);
            localStorage.setItem("customJobTitles", JSON.stringify(existingTitles));
          }
        }
      } catch {}
    }

    // Persist custom qualification too
    if (qualification) {
      try {
        const isInDefaults = QUALIFICATIONS.some(q => q.toLowerCase() === qualification.toLowerCase());
        if (!isInDefaults) {
          const existingQuals = JSON.parse(localStorage.getItem("customQualifications")) || [];
          const alreadyExists = existingQuals.some(q => q.toLowerCase() === qualification.toLowerCase());
          if (!alreadyExists) {
            existingQuals.push(qualification);
            localStorage.setItem("customQualifications", JSON.stringify(existingQuals));
          }
        }
      } catch {}
    }

    const existing = JSON.parse(localStorage.getItem("jobs")) || [];

    if (isEditMode) {
      // UPDATE existing job — preserve id, createdAt, status, postedBy
      const idx = existing.findIndex((j) => String(j.id) === String(editId));
      if (idx === -1) {
        toast("Job not found.", "error");
        return;
      }
      existing[idx] = {
        ...existing[idx],
        title,
        jobType: form.jobType,
        qualification,
        location: form.location.trim(),
        salary: `${form.salaryMin} - ${form.salaryMax} LPA`,
        hiringProcess: form.hiringProcess,
        passingYearRange: `${form.passFrom} - ${form.passTo}`,
        experienceRange: `${form.expFrom} - ${form.expTo}`,
        cgpa: form.cgpa,
        gender: form.gender,
        description: form.description.trim(),
        numberOfOpenings: form.numberOfOpenings,
        activeUntil: form.activeUntil || null,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem("jobs", JSON.stringify(existing));

      // Mirror the edit into the v2 backend (fire-and-forget)
      import("../data/apiV2").then(async (m) => {
        const v2Id = await m.v2JobIdFor(existing[idx].id);
        if (v2Id) {
          await m.updateJob(v2Id, {
            title,
            job_type: form.jobType,
            qualification,
            location: form.location.trim(),
            salary: `${form.salaryMin} - ${form.salaryMax} LPA`,
            hiring_process: form.hiringProcess,
            experience: `${form.expFrom} - ${form.expTo}`,
            gender: form.gender,
            description: form.description.trim(),
            number_of_openings: String(form.numberOfOpenings || ""),
            active_until: form.activeUntil || null,
            extra: {
              passingYearRange: `${form.passFrom} - ${form.passTo}`,
              cgpa: form.cgpa,
            },
          });
        }
      }).catch(() => {});
    } else {
      // CREATE new job — server first (v2: lands as "pending" until admin
      // approves), then mirror into the legacy collection with the same id.
      let serverId = null;
      setSubmitBusy(true);
      try {
        const { createJob } = await import("../data/apiV2");
        const serverJob = await createJob({
          title,
          job_type: form.jobType,
          qualification,
          location: form.location.trim(),
          salary: `${form.salaryMin} - ${form.salaryMax} LPA`,
          hiring_process: form.hiringProcess,
          experience: `${form.expFrom} - ${form.expTo}`,
          gender: form.gender,
          description: form.description.trim(),
          number_of_openings: String(form.numberOfOpenings || ""),
          active_until: form.activeUntil || null,
          extra: {
            passingYearRange: `${form.passFrom} - ${form.passTo}`,
            cgpa: form.cgpa,
          },
        });
        serverId = serverJob.client_id ?? serverJob.id;
      } catch {
        // API unreachable — legacy flow still records the job locally.
      } finally {
        setSubmitBusy(false);
      }

      const job = {
        id: serverId ?? Date.now(),
        title,
        jobType: form.jobType,
        qualification,
        location: form.location.trim(),
        salary: `${form.salaryMin} - ${form.salaryMax} LPA`,
        hiringProcess: form.hiringProcess,
        passingYearRange: `${form.passFrom} - ${form.passTo}`,
        experienceRange: `${form.expFrom} - ${form.expTo}`,
        cgpa: form.cgpa,
        gender: form.gender,
        description: form.description.trim(),
        numberOfOpenings: form.numberOfOpenings,
        activeUntil: form.activeUntil || null,
        postedBy: user.id,
        company: user.company || user.name || "Unknown Company",
        companyEmail: user.email,
        posterEmail: user.email,
        createdAt: new Date().toISOString(),
        status: "pending",
      };
      localStorage.setItem("jobs", JSON.stringify([job, ...existing]));
    }

    try { window.dispatchEvent(new Event("jobsChanged")); } catch {}

    setShowSuccess(true);
    setTimeout(() => navigate("/company-dashboard"), 1200);
  };

  // recruiter login
  const doLogin = async (e) => {
    e.preventDefault();
    setLoginErr("");

    // Server-side login first (v2 API)
    setLoginBusy(true);
    try {
      const { login: v2Login } = await import("../data/apiV2");
      const { user } = await v2Login(login.email.trim(), login.password);
      if (user.userType !== "recruiter") {
        setLoginErr("This is a candidate account. Recruiter login required.");
        return;
      }
      setShowLogin(false);
      setLogin({ email: "", password: "" });
      return;
    } catch (err) {
      if (err && err.status === 401) {
        setLoginErr("Invalid credentials or not a recruiter.");
        return;
      }
      // API unreachable — fall back to the legacy local check below.
    } finally {
      setLoginBusy(false);
    }

    const users = JSON.parse(localStorage.getItem("users")) || [];
    let found = users.find(
      (u) => u.email?.toLowerCase() === login.email.trim().toLowerCase() && u.password === login.password
    );

    if (!found) {
      const rc = JSON.parse(localStorage.getItem("registeredCompany"));
      if (
        rc &&
        rc.email?.toLowerCase() === login.email.trim().toLowerCase() &&
        rc.password === login.password
      ) {
        const idx = users.findIndex(u => u.email?.toLowerCase() === rc.email.toLowerCase());
        const recruiter = {
          id: idx >= 0 ? users[idx].id : Date.now(),
          userType: "recruiter",
          email: rc.email,
          password: rc.password,
          name: rc.name,
          company: rc.name,
          contact: rc.contact,
          createdAt: new Date().toISOString(),
        };
        if (idx >= 0) users[idx] = recruiter; else users.push(recruiter);
        localStorage.setItem("users", JSON.stringify(users));
        found = recruiter;
      }
    }

    if (!found) {
      setLoginErr("Invalid credentials or not a recruiter.");
      return;
    }

    if (found.userType !== "recruiter") {
      setLoginErr("This is a candidate account. Recruiter login required.");
      return;
    }

    localStorage.setItem("currentUser", JSON.stringify(found));
    try { window.dispatchEvent(new Event("authChanged")); } catch {}
    setShowLogin(false);
    setLogin({ email: "", password: "" });
  };

  const disabled = !canPost;

  // Today's date for the min attribute on activeUntil
  const todayStr = new Date().toISOString().split("T")[0];

  return (
    <div className="postjob-container">
      {/* HEADER */}
      <div className="postjob-header">
        <div>
          <h1 className="header-title">{isEditMode ? "Edit Job" : "Post a New Job"}</h1>
          <p className="header-subtitle">
            {isEditMode
              ? "Update the details below and save your changes"
              : "Fill in the details below to create a new job opening"}
          </p>
        </div>
        {canPost ? (
          <div className="status-badge status-active">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
              <polyline points="22 4 12 14.01 9 11.01"/>
            </svg>
            Recruiter Mode
          </div>
        ) : (
          <div className="status-badge status-warning">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
            Login Required
          </div>
        )}
      </div>

      {/* LOCKED CALLOUT */}
      {!canPost && (
        <div className="access-callout">
          <div className="callout-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
            </svg>
          </div>
          <div className="callout-content">
            <h3 className="callout-title">Recruiter Access Required</h3>
            <p className="callout-description">
              Please sign in with a recruiter account or register your company to post job openings.
            </p>
            <div className="callout-actions">
              <button className="btn-primary" onClick={() => setShowLogin(true)}>
                <span>Sign In</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="9 18 15 12 9 6"/>
                </svg>
              </button>
              <button
                className="btn-secondary"
                onClick={() => navigate("/register-company?from=post-job")}
              >
                Register Company
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FORM CARD */}
      <form onSubmit={handleSubmit} className="postjob-card">
        {/* JOB BASICS */}
        <div className="form-section">
          <div className="section-header">
            <div className="section-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="7" width="20" height="14" rx="2" ry="2"/>
                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
              </svg>
            </div>
            <div>
              <h2 className="section-title">Job Information</h2>
              <p className="section-description">Basic details about the position</p>
            </div>
          </div>

          <div className="form-grid">
            <div className="input-group">
              <label className="input-label">Job Title</label>
              <SearchableCombo
                value={form.jobTitle}
                onChange={handleChange}
                options={JOB_TITLES}
                fieldName="jobTitle"
                disabled={disabled}
                placeholder="Search or type job title..."
                storageKey="customJobTitles"
              />
              {errors.jobTitle && (
                <div className="error-message">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <circle cx="7" cy="7" r="6" fill="currentColor" opacity="0.1"/>
                    <path d="M7 4v3M7 9.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                  {errors.jobTitle}
                </div>
              )}
            </div>

            {form.jobTitle === "Other" && (
              <div className="input-group">
                <label className="input-label">Custom Title</label>
                <input
                  name="customJobTitle"
                  value={form.customJobTitle}
                  onChange={handleChange}
                  placeholder="Enter job title"
                  disabled={disabled}
                  className="input-field"
                />
              </div>
            )}

            <div className="input-group">
              <label className="input-label">Job Type</label>
              <select
                name="jobType"
                value={form.jobType}
                onChange={handleChange}
                disabled={disabled}
                className="input-field"
              >
                <option>Full-time</option>
                <option>Part-time</option>
                <option>Contract</option>
                <option>Internship</option>
                <option>Freelance</option>
              </select>
            </div>

            <div className="input-group">
              <label className="input-label">Qualification</label>
              <SearchableCombo
                value={form.qualification}
                onChange={handleChange}
                options={QUALIFICATIONS}
                fieldName="qualification"
                disabled={disabled}
                placeholder="Search or type qualification..."
                storageKey="customQualifications"
              />
              {errors.qualification && (
                <div className="error-message">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <circle cx="7" cy="7" r="6" fill="currentColor" opacity="0.1"/>
                    <path d="M7 4v3M7 9.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                  {errors.qualification}
                </div>
              )}
            </div>

            {(form.qualification === "other" || form.qualification === "Other") && (
              <div className="input-group">
                <label className="input-label">Custom Qualification</label>
                <input
                  name="customQualification"
                  value={form.customQualification}
                  onChange={handleChange}
                  placeholder="Your degree"
                  disabled={disabled}
                  className="input-field"
                />
              </div>
            )}

            <div className="input-group">
              <label className="input-label">Location</label>
              <input
                name="location"
                value={form.location}
                onChange={handleChange}
                disabled={disabled}
                placeholder="e.g. Bangalore, Remote"
                className={`input-field ${errors.location ? 'input-error' : ''}`}
              />
              {errors.location && (
                <div className="error-message">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <circle cx="7" cy="7" r="6" fill="currentColor" opacity="0.1"/>
                    <path d="M7 4v3M7 9.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                  {errors.location}
                </div>
              )}
            </div>

            <div className="input-group">
              <label className="input-label">Number of Openings</label>
              <input
                name="numberOfOpenings"
                type="number"
                value={form.numberOfOpenings}
                onChange={handleChange}
                disabled={disabled}
                placeholder="e.g. 5"
                className={`input-field ${errors.numberOfOpenings ? 'input-error' : ''}`}
              />
              {errors.numberOfOpenings && (
                <div className="error-message">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <circle cx="7" cy="7" r="6" fill="currentColor" opacity="0.1"/>
                    <path d="M7 4v3M7 9.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                  {errors.numberOfOpenings}
                </div>
              )}
            </div>

            {/* 🔥 NEW: Active Until field */}
            <div className="input-group">
              <label className="input-label">Active Until (Date)</label>
              <input
                name="activeUntil"
                type="date"
                value={form.activeUntil}
                onChange={handleChange}
                disabled={disabled}
                min={todayStr}
                className={`input-field ${errors.activeUntil ? 'input-error' : ''}`}
              />
              <small style={{ color: "#6b7280", fontSize: 12, marginTop: 4 }}>
                Job will auto-expire after this date. Leave blank for no expiry.
              </small>
              {errors.activeUntil && (
                <div className="error-message">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <circle cx="7" cy="7" r="6" fill="currentColor" opacity="0.1"/>
                    <path d="M7 4v3M7 9.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                  {errors.activeUntil}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* COMPENSATION */}
        <div className="form-section">
          <div className="section-header">
            <div className="section-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="1" x2="12" y2="23"/>
                <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
              </svg>
            </div>
            <div>
              <h2 className="section-title">Compensation & Details</h2>
              <p className="section-description">Salary range and other preferences</p>
            </div>
          </div>

          <div className="form-grid">
            <div className="input-group">
              <label className="input-label">Min Salary (LPA)</label>
              <input
                name="salaryMin"
                type="number"
                value={form.salaryMin}
                onChange={handleChange}
                disabled={disabled}
                placeholder="e.g. 6"
                className={`input-field ${errors.salaryMin ? 'input-error' : ''}`}
              />
              {errors.salaryMin && (
                <div className="error-message">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <circle cx="7" cy="7" r="6" fill="currentColor" opacity="0.1"/>
                    <path d="M7 4v3M7 9.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                  {errors.salaryMin}
                </div>
              )}
            </div>

            <div className="input-group">
              <label className="input-label">Max Salary (LPA)</label>
              <input
                name="salaryMax"
                type="number"
                value={form.salaryMax}
                onChange={handleChange}
                disabled={disabled}
                placeholder="e.g. 12"
                className={`input-field ${errors.salaryMax ? 'input-error' : ''}`}
              />
              {errors.salaryMax && (
                <div className="error-message">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <circle cx="7" cy="7" r="6" fill="currentColor" opacity="0.1"/>
                    <path d="M7 4v3M7 9.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                  {errors.salaryMax}
                </div>
              )}
            </div>

            <div className="input-group">
              <label className="input-label">Required CGPA / %</label>
              <input
                name="cgpa"
                value={form.cgpa}
                onChange={handleChange}
                disabled={disabled}
                placeholder="e.g. 7.0 or 60%"
                className="input-field"
              />
            </div>

            <div className="input-group">
              <label className="input-label">Gender Preference</label>
              <select
                name="gender"
                value={form.gender}
                onChange={handleChange}
                disabled={disabled}
                className="input-field"
              >
                <option>Any</option>
                <option>Male</option>
                <option>Female</option>
                <option>Other</option>
              </select>
            </div>
          </div>
        </div>

        {/* REQUIREMENTS */}
        <div className="form-section">
          <div className="section-header">
            <div className="section-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
                <line x1="16" y1="13" x2="8" y2="13"/>
                <line x1="16" y1="17" x2="8" y2="17"/>
                <polyline points="10 9 9 9 8 9"/>
              </svg>
            </div>
            <div>
              <h2 className="section-title">Candidate Requirements</h2>
              <p className="section-description">Experience and education criteria</p>
            </div>
          </div>

          <div className="form-grid">
            <div className="input-group">
              <label className="input-label">Passing Year From</label>
              <input
                name="passFrom"
                type="number"
                value={form.passFrom}
                onChange={handleChange}
                disabled={disabled}
                placeholder="e.g. 2020"
                className={`input-field ${errors.passFrom ? 'input-error' : ''}`}
              />
              {errors.passFrom && (
                <div className="error-message">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <circle cx="7" cy="7" r="6" fill="currentColor" opacity="0.1"/>
                    <path d="M7 4v3M7 9.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                  {errors.passFrom}
                </div>
              )}
            </div>

            <div className="input-group">
              <label className="input-label">Passing Year To</label>
              <input
                name="passTo"
                type="number"
                value={form.passTo}
                onChange={handleChange}
                disabled={disabled}
                placeholder="e.g. 2024"
                className={`input-field ${errors.passTo ? 'input-error' : ''}`}
              />
              {errors.passTo && (
                <div className="error-message">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <circle cx="7" cy="7" r="6" fill="currentColor" opacity="0.1"/>
                    <path d="M7 4v3M7 9.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                  {errors.passTo}
                </div>
              )}
            </div>

            <div className="input-group">
              <label className="input-label">Experience From (years)</label>
              <input
                name="expFrom"
                type="number"
                value={form.expFrom}
                onChange={handleChange}
                disabled={disabled}
                placeholder="e.g. 0"
                className={`input-field ${errors.expFrom ? 'input-error' : ''}`}
              />
              {errors.expFrom && (
                <div className="error-message">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <circle cx="7" cy="7" r="6" fill="currentColor" opacity="0.1"/>
                    <path d="M7 4v3M7 9.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                  {errors.expFrom}
                </div>
              )}
            </div>

            <div className="input-group">
              <label className="input-label">Experience To (years)</label>
              <input
                name="expTo"
                type="number"
                value={form.expTo}
                onChange={handleChange}
                disabled={disabled}
                placeholder="e.g. 3"
                className={`input-field ${errors.expTo ? 'input-error' : ''}`}
              />
              {errors.expTo && (
                <div className="error-message">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <circle cx="7" cy="7" r="6" fill="currentColor" opacity="0.1"/>
                    <path d="M7 4v3M7 9.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                  {errors.expTo}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* HIRING PROCESS */}
        <div className="form-section">
          <div className="section-header">
            <div className="section-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
              </svg>
            </div>
            <div>
              <h2 className="section-title">Hiring Process</h2>
              <p className="section-description">Select applicable interview methods</p>
            </div>
          </div>

          <div className="checkbox-grid">
            {[
              "Face-to-Face",
              "Group Discussion",
              "Telephonic",
              "Virtual",
              "Written Test",
              "Walk-in",
            ].map((p) => (
              <label
                key={p}
                className={`checkbox-item ${disabled ? 'checkbox-disabled' : ''}`}
              >
                <input
                  type="checkbox"
                  value={p}
                  checked={form.hiringProcess.includes(p)}
                  onChange={handleChange}
                  disabled={disabled}
                />
                <span className="checkbox-label">{p}</span>
                <svg className="checkbox-icon" width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M13.3 4L6 11.3 2.7 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </label>
            ))}
          </div>
        </div>

        {/* DESCRIPTION */}
        <div className="form-section">
          <div className="section-header">
            <div className="section-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </div>
            <div>
              <h2 className="section-title">Job Description</h2>
              <p className="section-description">Detailed description of the role</p>
            </div>
          </div>

          <div className="input-group" style={{ gridColumn: '1 / -1' }}>
            <label className="input-label">Description</label>
            <textarea
              name="description"
              rows={6}
              value={form.description}
              onChange={handleChange}
              disabled={disabled}
              placeholder="Describe the role, responsibilities, and requirements..."
              className={`input-field ${errors.description ? 'input-error' : ''}`}
              style={{ resize: 'vertical' }}
            />
            {errors.description && (
              <div className="error-message">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <circle cx="7" cy="7" r="6" fill="currentColor" opacity="0.1"/>
                  <path d="M7 4v3M7 9.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
                {errors.description}
              </div>
            )}
          </div>
        </div>

        {/* SUBMIT */}
        <div className="form-actions">
          <button
            type="submit"
            disabled={disabled || submitBusy}
            className="btn-primary btn-submit"
            style={submitBusy ? { opacity: 0.7, cursor: "wait" } : undefined}
          >
            <span>{submitBusy ? "Saving…" : isEditMode ? "Save Changes" : "Post Job"}</span>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          </button>
        </div>

        {showSuccess && (
          <div className="success-message">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
            {isEditMode ? "Job updated successfully! Redirecting..." : "Job posted successfully! Redirecting..."}
          </div>
        )}
      </form>

      {/* LOGIN MODAL */}
      {showLogin && (
        <div className="modal-overlay" onClick={() => setShowLogin(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                  <circle cx="12" cy="7" r="4"/>
                </svg>
              </div>
              <div>
                <h3 className="modal-title">Recruiter Login</h3>
                <p className="modal-description">Sign in to post jobs and manage applications</p>
              </div>
              <button className="modal-close" onClick={() => setShowLogin(false)}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>

            <form onSubmit={doLogin} className="modal-form">
              <div className="input-group">
                <label className="input-label">Email Address</label>
                <input
                  value={login.email}
                  onChange={(e) => setLogin({ ...login, email: e.target.value })}
                  className="input-field"
                  type="email"
                  placeholder="your@email.com"
                  required
                />
              </div>

              <div className="input-group">
                <label className="input-label">Password</label>
                <div style={{ position: 'relative' }}>
                  <input
                    value={login.password}
                    onChange={(e) => setLogin({ ...login, password: e.target.value })}
                    className="input-field"
                    type={showLoginPassword ? "text" : "password"}
                    placeholder="••••••••"
                    required
                    style={{ paddingRight: '42px' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword(p => !p)}
                    style={{
                      position: 'absolute', right: '10px', top: '50%',
                      transform: 'translateY(-50%)', background: 'none',
                      border: 'none', cursor: 'pointer', color: '#6b7280',
                      padding: '4px', fontSize: '16px'
                    }}
                  >
                    {showLoginPassword ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>

              {loginErr && (
                <div className="login-error">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <circle cx="8" cy="8" r="7" fill="currentColor" opacity="0.1"/>
                    <path d="M8 5v3M8 10.5v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                  {loginErr}
                </div>
              )}

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowLogin(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={loginBusy} style={loginBusy ? { opacity: 0.7, cursor: "wait" } : undefined}>
                  <span>{loginBusy ? "Signing in…" : "Sign In"}</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="9 18 15 12 9 6"/>
                  </svg>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STYLES */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

        :root {
          --primary: #16a34a;
          --primary-dark: #15803d;
          --primary-light: #22c55e;
          --warning: #f59e0b;
          --error: #ef4444;
          --gray-50: #f9fafb;
          --gray-100: #f3f4f6;
          --gray-200: #e5e7eb;
          --gray-300: #d1d5db;
          --gray-400: #9ca3af;
          --gray-500: #6b7280;
          --gray-600: #4b5563;
          --gray-700: #374151;
          --gray-800: #1f2937;
          --gray-900: #111827;
        }

        .postjob-container {
          font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          min-height: 100vh;
          background: linear-gradient(135deg, #004182 100%);
          padding: 40px 20px;
          position: relative;
        }

        .postjob-container::before {
          content: '';
          position: absolute;
          inset: 0;
          background-image: 
            radial-gradient(circle at 25% 25%, rgba(255, 255, 255, 0.1) 0%, transparent 50%),
            radial-gradient(circle at 75% 75%, rgba(255, 255, 255, 0.15) 0%, transparent 50%);
          pointer-events: none;
        }

        .postjob-header {
          max-width: 1000px;
          margin: 0 auto 32px;
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 20px;
          position: relative;
          z-index: 1;
          animation: fadeInDown 0.6s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .header-title {
          font-size: clamp(28px, 4vw, 40px);
          font-weight: 800;
          color: white;
          margin: 0 0 8px 0;
          line-height: 1.2;
          letter-spacing: -0.02em;
        }

        .header-subtitle {
          font-size: 16px;
          color: rgba(255, 255, 255, 0.9);
          margin: 0;
          font-weight: 500;
        }

        .status-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 18px;
          border-radius: 100px;
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 0.3px;
          backdrop-filter: blur(10px);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        }

        .status-active {
          background: rgba(255, 255, 255, 0.25);
          border: 1px solid rgba(255, 255, 255, 0.4);
          color: white;
        }

        .status-warning {
          background: rgba(245, 158, 11, 0.2);
          border: 1px solid rgba(245, 158, 11, 0.4);
          color: #fef3c7;
        }

        .access-callout {
          max-width: 1000px;
          margin: 0 auto 32px;
          background: white;
          border-radius: 20px;
          padding: 28px;
          display: flex;
          gap: 20px;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.12);
          position: relative;
          z-index: 1;
          animation: fadeInUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.1s backwards;
        }

        .callout-icon {
          width: 56px;
          height: 56px;
          border-radius: 16px;
          background: linear-gradient(135deg, var(--warning) 0%, #ea580c 100%);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          box-shadow: 0 8px 16px rgba(245, 158, 11, 0.3);
        }

        .callout-content { flex: 1; }
        .callout-title { font-size: 20px; font-weight: 800; color: var(--gray-900); margin: 0 0 8px 0; letter-spacing: -0.01em; }
        .callout-description { font-size: 15px; color: var(--gray-600); margin: 0 0 20px 0; line-height: 1.6; font-weight: 500; }
        .callout-actions { display: flex; gap: 12px; flex-wrap: wrap; }

        .postjob-card {
          max-width: 1000px;
          margin: 0 auto;
          background: white;
          border-radius: 24px;
          box-shadow: 0 25px 50px rgba(0, 0, 0, 0.15);
          padding: 40px;
          position: relative;
          z-index: 1;
          animation: fadeInUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.2s backwards;
        }

        .form-section { margin-bottom: 48px; }
        .form-section:last-of-type { margin-bottom: 32px; }

        .section-header {
          display: flex;
          align-items: flex-start;
          gap: 16px;
          margin-bottom: 28px;
          padding-bottom: 20px;
          border-bottom: 2px solid var(--gray-100);
        }

        .section-icon {
          width: 44px;
          height: 44px;
          border-radius: 12px;
          background: linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          box-shadow: 0 4px 12px rgba(22, 163, 74, 0.3);
        }

        .section-title { font-size: 20px; font-weight: 700; color: var(--gray-900); margin: 0 0 4px 0; letter-spacing: -0.01em; }
        .section-description { font-size: 14px; color: var(--gray-500); margin: 0; font-weight: 500; }

        .form-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 24px;
        }

        .input-group { display: flex; flex-direction: column; }

        .input-label {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 14px;
          font-weight: 600;
          color: var(--gray-700);
          margin-bottom: 8px;
          letter-spacing: -0.01em;
        }

        .input-field {
          width: 100%;
          padding: 14px 16px;
          font-size: 15px;
          font-weight: 500;
          color: var(--gray-900);
          background: white;
          border: 2px solid var(--gray-200);
          border-radius: 12px;
          outline: none;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
          font-family: 'DM Sans', sans-serif;
        }

        .input-field::placeholder { color: var(--gray-400); font-weight: 500; }
        .input-field:hover:not(:disabled) { border-color: var(--gray-300); }
        .input-field:focus { border-color: var(--primary); box-shadow: 0 0 0 4px rgba(22, 163, 74, 0.1); }
        .input-field:disabled { background: var(--gray-50); color: var(--gray-500); cursor: not-allowed; opacity: 0.6; }
        .input-field.input-error { border-color: var(--error); background: rgba(239, 68, 68, 0.02); }
        .input-field.input-error:focus { box-shadow: 0 0 0 4px rgba(239, 68, 68, 0.1); }

        select.input-field {
          cursor: pointer;
          appearance: none;
          background-image: url("data:image/svg+xml,%3Csvg width='12' height='8' viewBox='0 0 12 8' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1.5L6 6.5L11 1.5' stroke='%234b5563' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 16px center;
          padding-right: 44px;
        }

        .error-message { display: flex; align-items: center; gap: 6px; margin-top: 8px; font-size: 13px; font-weight: 600; color: var(--error); }
        .error-message svg { flex-shrink: 0; }

        .checkbox-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
        .checkbox-item {
          position: relative; display: flex; align-items: center; gap: 12px;
          padding: 14px 16px; background: var(--gray-50);
          border: 2px solid var(--gray-200); border-radius: 12px; cursor: pointer;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .checkbox-item:hover:not(.checkbox-disabled) { border-color: var(--primary); background: rgba(22, 163, 74, 0.05); }
        .checkbox-item input[type="checkbox"] { position: absolute; opacity: 0; pointer-events: none; }
        .checkbox-item input[type="checkbox"]:checked + .checkbox-label { color: var(--primary); font-weight: 600; }
        .checkbox-item input[type="checkbox"]:checked ~ .checkbox-icon { opacity: 1; color: var(--primary); }
        .checkbox-item:has(input:checked) { border-color: var(--primary); background: rgba(22, 163, 74, 0.05); }
        .checkbox-label { flex: 1; font-size: 14px; font-weight: 500; color: var(--gray-700); transition: all 0.2s ease; }
        .checkbox-icon { opacity: 0; transition: opacity 0.2s ease; flex-shrink: 0; }
        .checkbox-disabled { opacity: 0.5; cursor: not-allowed; pointer-events: none; }

        .form-actions { display: flex; justify-content: flex-end; padding-top: 24px; border-top: 1px solid var(--gray-200); }

        .btn-primary {
          display: inline-flex; align-items: center; gap: 8px;
          padding: 14px 28px; font-size: 15px; font-weight: 700; color: white;
          background: linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%);
          border: none; border-radius: 12px; cursor: pointer;
          transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
          box-shadow: 0 4px 12px rgba(22, 163, 74, 0.3);
          font-family: 'DM Sans', sans-serif; letter-spacing: -0.01em;
        }
        .btn-primary:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(22, 163, 74, 0.4); }
        .btn-primary:active:not(:disabled) { transform: translateY(0); }
        .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; transform: none !important; }

        .btn-secondary {
          display: inline-flex; align-items: center; gap: 8px;
          padding: 14px 28px; font-size: 15px; font-weight: 700;
          color: var(--gray-700); background: white;
          border: 2px solid var(--gray-300); border-radius: 12px; cursor: pointer;
          transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
          font-family: 'DM Sans', sans-serif; letter-spacing: -0.01em;
        }
        .btn-secondary:hover { background: var(--gray-50); border-color: var(--gray-400); }

        .success-message {
          display: flex; align-items: center; justify-content: center;
          gap: 12px; margin-top: 24px; padding: 16px 24px;
          background: linear-gradient(135deg, rgba(22, 163, 74, 0.1) 0%, rgba(21, 128, 61, 0.05) 100%);
          border: 2px solid var(--primary); border-radius: 12px;
          color: var(--primary-dark); font-weight: 700; font-size: 15px;
          animation: slideIn 0.4s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .modal-overlay {
          position: fixed; inset: 0; background: rgba(0, 0, 0, 0.6);
          backdrop-filter: blur(8px); display: flex; align-items: center; justify-content: center;
          padding: 20px; z-index: 1000; animation: fadeIn 0.3s ease;
        }
        .modal-content {
          width: 100%; max-width: 480px; background: white;
          border-radius: 24px; padding: 32px;
          box-shadow: 0 25px 50px rgba(0, 0, 0, 0.3);
          animation: modalSlideUp 0.4s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .modal-header { display: flex; align-items: flex-start; gap: 16px; margin-bottom: 28px; }
        .modal-icon {
          width: 48px; height: 48px; border-radius: 12px;
          background: linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%);
          color: white; display: flex; align-items: center; justify-content: center;
          flex-shrink: 0; box-shadow: 0 4px 12px rgba(22, 163, 74, 0.3);
        }
        .modal-title { font-size: 22px; font-weight: 800; color: var(--gray-900); margin: 0 0 4px 0; letter-spacing: -0.01em; }
        .modal-description { font-size: 14px; color: var(--gray-500); margin: 0; font-weight: 500; }
        .modal-close {
          margin-left: auto; width: 36px; height: 36px; border-radius: 8px;
          background: var(--gray-100); border: none; color: var(--gray-600);
          display: flex; align-items: center; justify-content: center;
          cursor: pointer; transition: all 0.2s ease; flex-shrink: 0;
        }
        .modal-close:hover { background: var(--gray-200); }
        .modal-form { display: flex; flex-direction: column; gap: 20px; }
        .login-error {
          display: flex; align-items: center; gap: 8px; padding: 12px 16px;
          background: rgba(239, 68, 68, 0.05); border: 1px solid rgba(239, 68, 68, 0.2);
          border-radius: 10px; color: var(--error); font-size: 14px; font-weight: 600;
        }
        .modal-actions { display: flex; justify-content: flex-end; gap: 12px; margin-top: 8px; }

        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes fadeInDown { from { opacity: 0; transform: translateY(-20px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes modalSlideUp { from { opacity: 0; transform: translateY(40px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes slideIn { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }

        @media (max-width: 768px) {
          .postjob-container { padding: 24px 16px; }
          .postjob-header { flex-direction: column; gap: 16px; margin-bottom: 24px; }
          .header-title { font-size: 24px; }
          .status-badge { align-self: flex-start; }
          .access-callout { flex-direction: column; padding: 24px; }
          .postjob-card { padding: 28px 24px; border-radius: 20px; }
          .form-section { margin-bottom: 40px; }
          .section-header { gap: 12px; margin-bottom: 24px; }
          .section-icon { width: 40px; height: 40px; }
          .section-title { font-size: 18px; }
          .form-grid { grid-template-columns: 1fr; gap: 20px; }
          .checkbox-grid { grid-template-columns: 1fr; }
          .form-actions { flex-direction: column; }
          .btn-primary, .btn-secondary { width: 100%; justify-content: center; }
          .callout-actions { flex-direction: column; }
          .callout-actions .btn-primary, .callout-actions .btn-secondary { width: 100%; justify-content: center; }
          .modal-content { padding: 24px; }
          .modal-header { margin-bottom: 24px; }
          .modal-actions { flex-direction: column-reverse; }
          .modal-actions .btn-primary, .modal-actions .btn-secondary { width: 100%; justify-content: center; }
        }

        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>
    </div>
  );
}