// Made-up records for the demo. No real people, companies or tax numbers.
export function demoData() {
  let n = 0;
  const cover = (from, to) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="800" height="450" fill="url(#g)"/><path d="M180 450V210h200v240zM400 450V130h230v320z" fill="#fff" opacity=".25"/></svg>`)}`;
  const add = (rows) => rows.map((r) => ({ id: `d${++n}`, created_date: new Date(Date.UTC(2026, 11, 1) + n * 60000).toISOString(), ...r }));
  const project = add([
    { name: "Κατοικία Α", description: "Διώροφη κατοικία με υπόγειο", status: "in_progress", property_type: "residential", address: "Οδός Δοκιμής 1", budget: 280000, start_date: "2026-04-06", target_completion: "2027-06-30", progress: 45, priority: "high", built_area: 185, cover_image: cover("#1e3a5f", "#6f8fb3") },
    { name: "Ανακαίνιση Β", description: "Ανακαίνιση διαμερίσματος 95 τ.μ.", status: "in_progress", property_type: "residential", address: "Οδός Δοκιμής 2", budget: 62000, start_date: "2026-09-14", target_completion: "2027-02-26", progress: 70, priority: "medium", built_area: 95, cover_image: cover("#8a6d2f", "#c9a962") },
    { name: "Κατάστημα Γ", description: "Μελέτη και άδεια", status: "planning", property_type: "commercial", address: "Οδός Δοκιμής 3", budget: 120000, start_date: "2027-02-01", target_completion: "2027-12-17", progress: 5, priority: "medium", built_area: 140, cover_image: cover("#2f5d50", "#7fb3a3") },
  ]);
  const [a, b, c] = project.map((p) => p.id);
  const project_phase = add([["Θεμελίωση", "bg-amber-100 text-amber-700"], ["Σκελετός", "bg-blue-100 text-blue-700"], ["Τοιχοποιία", "bg-rose-100 text-rose-700"], ["Εγκαταστάσεις", "bg-purple-100 text-purple-700"], ["Τελειώματα", "bg-emerald-100 text-emerald-700"]].map(([name, color], i) => ({ name, color, order: i + 1 })));
  const phase = Object.fromEntries(project_phase.map((p) => [p.name, p.id]));
  const subcategory = add([["Εκσκαφές", "Θεμελίωση"], ["Σκυρόδεμα", "Σκελετός"], ["Σίδερα", "Σκελετός"], ["Τούβλα", "Τοιχοποιία"], ["Ηλεκτρολογικά", "Εγκαταστάσεις"], ["Υδραυλικά", "Εγκαταστάσεις"], ["Πλακάκια", "Τελειώματα"], ["Χρώματα", "Τελειώματα"]].map(([name, p]) => ({ name, phase_id: phase[p] })));
  const inv = (project_id, invoice_number, vendor_client, date, type, category, sub, net, status, description) => ({ project_id, invoice_number, vendor_client, date, type, category, subcategory: sub, subtotal: net, tax_amount: net * 0.24, total_amount: net * 1.24, status, description, payment_source: "Τράπεζα", items: [] });
  const exp = (project_id, category, sub, payee, description, date, amount, payment_source) => ({ project_id, category, subcategory: sub, payee, description, date, amount, payment_source });
  return {
    app_user: [{ id: "demo-user", email: "demo@example.com", full_name: "Δοκιμαστικός Χρήστης", role: "admin", created_date: "2026-12-01" }],
    project, project_phase, subcategory,
    payment_source: add([{ name: "Τράπεζα" }, { name: "Μετρητά" }]),
    contact: add([
      { name: "Πελάτης Α", category: "client", phones: ["210 0000001"], emails: ["pelatis.a@example.com"], city: "Αθήνα" },
      { name: "Υλικά Δοκιμή ΑΕ", category: "supplier", company: "Υλικά Δοκιμή ΑΕ", phones: ["210 0000002"], emails: ["ylika@example.com"], city: "Αθήνα" },
      { name: "Συνεργείο Ηλεκτρολόγων", category: "contractor", phones: ["210 0000003"], emails: [], city: "Πειραιάς" },
      { name: "Συνεργάτης Μηχανικός", category: "partner", phones: ["210 0000004"], emails: ["mixanikos@example.com"], city: "Αθήνα" },
    ]),
    expense: add([
      exp(a, "subcontractor", "Εκσκαφές", "Χωματουργικά Δοκιμή", "Εκσκαφή θεμελίων", "2026-04-20", 9200, "Τράπεζα"),
      exp(a, "materials", "Σίδερα", "Υλικά Δοκιμή ΑΕ", "Οπλισμός", "2026-05-18", 18600, "Τράπεζα"),
      exp(a, "labor", "Σκυρόδεμα", "Συνεργείο μπετόν", "Πλάκα ισογείου", "2026-07-02", 12400, "Τράπεζα"),
      exp(b, "labor", "Πλακάκια", "Πλακάς", "Μπάνιο και κουζίνα", "2026-11-12", 3800, "Μετρητά"),
      exp(b, "materials", "Χρώματα", "Υλικά Δοκιμή ΑΕ", "Χρώματα", "2026-12-10", 940, "Μετρητά"),
      // Came from invoice T-103 below, which is marked transferred: must count once.
      exp(b, "materials", "Πλακάκια", "Υλικά Δοκιμή ΑΕ", "Τ-103", "2026-10-28", 3720, "Τράπεζα"),
    ]),
    invoice: add([
      inv(a, "Τ-101", "Υλικά Δοκιμή ΑΕ", "2026-06-11", "expense", "materials", "Σκυρόδεμα", 15000, "pending", "Έτοιμο σκυρόδεμα"),
      inv(a, "Τ-102", "Συνεργείο Ηλεκτρολόγων", "2026-11-23", "expense", "subcontractor", "Ηλεκτρολογικά", 6500, "pending", "Α΄ φάση"),
      inv(b, "Τ-103", "Υλικά Δοκιμή ΑΕ", "2026-10-28", "expense", "materials", "Πλακάκια", 3000, "transferred", "Πλακάκια"),
    ]),
    income: add([
      { project_id: a, source: "Πελάτης Α", description: "Προκαταβολή", date: "2026-04-10", amount: 60000, category: "sales", payment_source: "Τράπεζα" },
      { project_id: a, source: "Πελάτης Α", description: "Β΄ δόση", date: "2026-08-03", amount: 45000, category: "sales", payment_source: "Τράπεζα" },
      { project_id: b, source: "Πελάτης Β", description: "Προκαταβολή", date: "2026-09-15", amount: 25000, category: "sales", payment_source: "Τράπεζα" },
    ]),
    budget_item: add([
      { project_id: a, category: "subcontractor", subcategory: "Εκσκαφές", description: "Εκσκαφές", quantity: 1, unit: "κ.α.", unit_cost: 10000, total_cost: 10000 },
      { project_id: a, category: "materials", subcategory: "Σκυρόδεμα", description: "Σκυρόδεμα C25/30", quantity: 180, unit: "m³", unit_cost: 110, total_cost: 19800 },
      { project_id: a, category: "materials", subcategory: "Σίδερα", description: "Οπλισμός", quantity: 16000, unit: "kg", unit_cost: 1.2, total_cost: 19200 },
      { project_id: b, category: "materials", subcategory: "Πλακάκια", description: "Πλακάκια", quantity: 70, unit: "m²", unit_cost: 55, total_cost: 3850 },
    ]),
    task: add([
      { title: "Έλεγχος οπλισμού ορόφου", project_id: a, phase: "construction", status: "in_progress", priority: "high", due_date: "2027-01-12" },
      { title: "Παραγγελία κουφωμάτων", project_id: b, phase: "finishing", status: "todo", priority: "urgent", due_date: "2027-01-08" },
      { title: "Φάκελος άδειας", project_id: c, phase: "permits", status: "todo", priority: "medium", due_date: "2027-02-15" },
      { title: "Μέτρηση χώρου", project_id: b, phase: "pre_construction", status: "completed", priority: "low", due_date: "2026-09-10" },
    ]),
    payroll: add([{ employee_name: "Εργαζόμενος Α", specialty: "Τεχνίτης", period: "11/2026", period_type: "regular", payroll_type: "operational", payment_date: "2026-11-30", gross_salary: 1300, net_salary: 1040, employer_insurance_amount: 290, total_insurance_deductions: 175, payment_source: "Τράπεζα" }]),
    general_expense: add([{ description: "Ενοίκιο γραφείου", expense_type: "operational", category: "Ενοίκιο", amount: 650, date: "2026-12-01", payment_source: "Τράπεζα" }, { description: "Καύσιμα", expense_type: "operational", category: "Μετακινήσεις", amount: 180, date: "2026-12-14", payment_source: "Μετρητά" }]),
    general_income: add([{ description: "Μελέτη εφαρμογής", income_type: "operational", category: "Μελέτες", net_amount: 2500, vat_amount: 600, total_amount: 3100, date: "2026-12-09", payment_source: "Τράπεζα", payer: "Πελάτης Δ" }]),
    construction_note: add([{ project_id: a, date: "2026-12-18", weather: { description: "Αίθριος" }, technicians: ["Συνεργείο Ηλεκτρολόγων"], engineers: [], subcontractors: [], visitors: [], equipment_used: [], materials_delivered: [], photos: [], work_performed: "Σωληνώσεις ορόφου", notes: "" }]),
  };
}
