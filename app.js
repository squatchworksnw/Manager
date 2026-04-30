const STORAGE_KEY = "remodel-tracker-v1";
const DRAFT_KEY = "remodel-tracker-drafts-v1";
const BACKEND_URL_KEY = "remodel-tracker-backend-url-v1";
const DEFAULT_BACKEND_URL = "https://script.google.com/macros/s/AKfycbyDGqK8JGqZ6hozLTr9y8Ass5oEdvWXDv8oT0rguiZoEtYYB2S3xFGE6b2lrmrYlptgug/exec";

const seedData = {
  projectName: "Kitchen and Bath Remodel",
  targetDate: "2026-08-28",
  expectedDuration: "14 weeks",
  rooms: [
    { id: crypto.randomUUID(), name: "Kitchen", budget: 42000, sqft: 240, duration: "8 weeks", status: "Planning" },
    { id: crypto.randomUUID(), name: "Primary Bath", budget: 28000, sqft: 95, duration: "6 weeks", status: "In progress" },
    { id: crypto.randomUUID(), name: "Laundry", budget: 9000, sqft: 55, duration: "2 weeks", status: "Waiting" }
  ],
  tasks: [
    { id: crypto.randomUUID(), title: "Finalize cabinet layout", room: "Kitchen", start: "2026-05-06", due: "2026-05-08", duration: "3 days", status: "Doing" },
    { id: crypto.randomUUID(), title: "Confirm shower tile lead time", room: "Primary Bath", start: "2026-05-13", due: "2026-05-13", duration: "1 day", status: "Todo" },
    { id: crypto.randomUUID(), title: "Schedule rough plumbing walk-through", room: "Laundry", start: "2026-05-20", due: "2026-05-20", duration: "2 hours", status: "Blocked" }
  ],
  materials: [],
  bids: [
    {
      id: crypto.randomUUID(),
      contractor: "Northline Build Co.",
      amount: 76500,
      timeline: "10 weeks",
      included: "Labor, rough materials, cabinets install, tile labor",
      exclusions: "Appliances, decorative lighting, permit fees",
      contact: "alex@northline.example",
      status: "Considering"
    },
    {
      id: crypto.randomUUID(),
      contractor: "Harbor House Renovation",
      amount: 82750,
      timeline: "8 weeks",
      included: "Labor, project management, finish carpentry, tile labor",
      exclusions: "Cabinets, fixtures, unknown subfloor repairs",
      contact: "555-0144",
      status: "Favorite"
    }
  ],
  expenses: [
    { id: crypto.randomUUID(), item: "Cabinet allowance", amount: 18500, type: "Estimate" },
    { id: crypto.randomUUID(), item: "Tile deposit", amount: 2400, type: "Committed" },
    { id: crypto.randomUUID(), item: "Design consult", amount: 950, type: "Paid" }
  ],
  decisions: [
    { id: crypto.randomUUID(), title: "Quartz vs. porcelain countertop", owner: "Beeja", status: "Researching" },
    { id: crypto.randomUUID(), title: "Keep tub or convert to shower", owner: "Beeja", status: "Open" }
  ],
  maintenanceCalendar: [],
  recurringMaintenance: [],
  fleetSchedule: [],
  fleetVehicles: [],
  mileageLog: [],
  repairLog: [],
  walkthroughChecklist: [],
  facilitiesInstructions: []
};

let state = normalizeState(loadState());
let activeMaterialTaskId = "";
let draftRestorePending = true;
let saveStatusTimer;

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0
});

const formCollections = {
  roomForm: "rooms",
  taskForm: "tasks",
  bidForm: "bids",
  expenseForm: "expenses",
  decisionForm: "decisions"
};

const submitText = {
  roomForm: "Add room",
  taskForm: "Add task",
  bidForm: "Add bid",
  expenseForm: "Add cost",
  decisionForm: "Add decision"
};

const cycles = {
  rooms: ["Planning", "In progress", "Waiting", "Done"],
  tasks: ["Todo", "Doing", "Blocked", "Done"],
  materials: ["Needed", "Quoted", "Ordered", "Received"],
  maintenanceCalendar: ["Scheduled", "In progress", "Complete", "Skipped"],
  bids: ["Considering", "Need details", "Favorite", "Declined"],
  expenses: ["Estimate", "Committed", "Paid"],
  decisions: ["Open", "Researching", "Decided"]
};

const facilityFilters = {
  maintenanceLocation: "",
  maintenanceFrequency: "",
  maintenanceStatus: "",
  recurringLocation: "",
  recurringFrequency: "",
  recurringAssigned: "",
  fleetVehicle: "",
  fleetStatus: "",
  mileageVehicle: "",
  repairStatus: "",
  walkthroughLocation: "",
  walkthroughStatus: ""
};

let activeFacilityReport = "";

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : structuredClone(seedData);
  } catch (error) {
    return structuredClone(seedData);
  }
}

function normalizeState(data) {
  return {
    ...structuredClone(seedData),
    ...data,
    expectedDuration: data.expectedDuration || "Time TBD",
    rooms: (data.rooms || []).map((room) => ({ sqft: 0, duration: "Time TBD", ...room })),
    tasks: (data.tasks || []).map((task) => ({ duration: "Time TBD", start: task.start || task.due, ...task })),
    materials: data.materials || [],
    bids: (data.bids || []).map(normalizeBid),
    expenses: data.expenses || [],
    decisions: data.decisions || [],
    maintenanceCalendar: (data.maintenanceCalendar || []).map(normalizeMaintenanceCalendarItem),
    recurringMaintenance: (data.recurringMaintenance || []).map(normalizeRecurringMaintenanceItem),
    fleetSchedule: (data.fleetSchedule || []).map(normalizeFleetScheduleItem),
    fleetVehicles: (data.fleetVehicles || []).map(normalizeFleetVehicleItem),
    mileageLog: (data.mileageLog || []).map(normalizeMileageLogItem),
    repairLog: (data.repairLog || []).map(normalizeRepairLogItem),
    walkthroughChecklist: (data.walkthroughChecklist || []).map(normalizeWalkthroughItem),
    facilitiesInstructions: (data.facilitiesInstructions || []).map(normalizeFacilityInstruction)
  };
}

function normalizeMaintenanceCalendarItem(item) {
  return {
    id: item.id || crypto.randomUUID(),
    date: normalizeDateValue(item.date),
    task: item.task || "",
    frequency: item.frequency || inferFrequency(item.task || ""),
    location: item.location || inferLocation(item.task || ""),
    category: item.category || inferCategory(item.task || ""),
    status: item.status || "Scheduled",
    notes: item.notes || ""
  };
}

function normalizeRecurringMaintenanceItem(item) {
  return {
    id: item.id || crypto.randomUUID(),
    frequency: item.frequency || "",
    locationArea: item.locationArea || "",
    task: item.task || "",
    assignedTo: item.assignedTo || "",
    timing: item.timing || "",
    notes: item.notes || ""
  };
}

function normalizeFleetScheduleItem(item) {
  return {
    id: item.id || crypto.randomUUID(),
    frequency: item.frequency || "",
    task: item.task || "",
    appliesTo: item.appliesTo || "",
    suggestedTiming: item.suggestedTiming || "",
    wearTearItems: item.wearTearItems || "",
    trigger: item.trigger || "",
    assignedTo: item.assignedTo || "",
    notes: item.notes || ""
  };
}

function normalizeFleetVehicleItem(item) {
  return {
    id: item.id || crypto.randomUUID(),
    vehicle: item.vehicle || "",
    type: item.type || "",
    plateVin: item.plateVin || "",
    currentMileage: toNumberOrBlank(item.currentMileage),
    lastOilChangeMileage: toNumberOrBlank(item.lastOilChangeMileage),
    nextOilChangeDue: item.nextOilChangeDue || "",
    lastTireRotation: item.lastTireRotation || "",
    nextTireRotationDue: item.nextTireRotationDue || "",
    lastServiceDate: normalizeDateValue(item.lastServiceDate),
    status: item.status || "",
    notes: item.notes || ""
  };
}

function normalizeMileageLogItem(item) {
  const startMileage = toNumberOrBlank(item.startMileage);
  const endMileage = toNumberOrBlank(item.endMileage);
  return {
    id: item.id || crypto.randomUUID(),
    date: normalizeDateValue(item.date),
    vehicle: item.vehicle || "",
    startMileage,
    endMileage,
    milesDriven: item.milesDriven !== "" && item.milesDriven != null ? Number(item.milesDriven) : calculateMilesDriven(startMileage, endMileage),
    driverInitials: item.driverInitials || "",
    notes: item.notes || ""
  };
}

function normalizeRepairLogItem(item) {
  return {
    id: item.id || crypto.randomUUID(),
    date: normalizeDateValue(item.date),
    areaSystemVehicle: item.areaSystemVehicle || "",
    issue: item.issue || "",
    actionTaken: item.actionTaken || "",
    contractorVendor: item.contractorVendor || "",
    cost: Number(item.cost || 0),
    status: item.status || "",
    followUpDate: normalizeDateValue(item.followUpDate),
    notes: item.notes || ""
  };
}

function normalizeWalkthroughItem(item) {
  return {
    id: item.id || crypto.randomUUID(),
    location: item.location || "",
    checkArea: item.checkArea || "",
    itemToInspect: item.itemToInspect || "",
    status: item.status || "",
    notesFollowUp: item.notesFollowUp || ""
  };
}

function normalizeFacilityInstruction(item) {
  return {
    id: item.id || crypto.randomUUID(),
    topic: item.topic || "",
    instruction: item.instruction || ""
  };
}

function normalizeBid(bid) {
  return {
    id: bid.id || crypto.randomUUID(),
    contractor: bid.contractor || "",
    amount: Number(bid.amount || 0),
    timeline: bid.timeline || "",
    included: bid.included || "",
    exclusions: bid.exclusions || "",
    allowanceAmount: Number(bid.allowanceAmount || 0),
    materialsIncluded: bid.materialsIncluded || "",
    laborIncluded: bid.laborIncluded || "",
    permitFeesIncluded: bid.permitFeesIncluded || "",
    bidDocumentName: bid.bidDocumentName || "",
    bidPdfUrl: bid.bidPdfUrl || "",
    bidReceivedDate: normalizeDateValue(bid.bidReceivedDate),
    contact: bid.contact || "",
    notes: bid.notes || "",
    status: bid.status || "Considering"
  };
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    showSaveStatus("Saved");
    return true;
  } catch (error) {
    showSaveStatus("Storage blocked - use Save Backup");
    return false;
  }
}

function render() {
  document.querySelector("#projectName").value = state.projectName;
  document.querySelector("#targetDate").value = state.targetDate;
  document.querySelector("#expectedDuration").value = state.expectedDuration || "";
  document.querySelector("#backendUrl").value = getBackendUrl();
  renderStats();
  renderRooms();
  renderTasks();
  renderCalendar();
  renderBids();
  renderExpenses();
  renderDecisions();
  renderFacilities();
  renderPrintReport();
  syncRoomSelect();
  if (draftRestorePending) {
    restoreDrafts();
    draftRestorePending = false;
  }
}

function renderStats() {
  const totals = getTotals();

  document.querySelector("#totalBudget").textContent = money.format(totals.totalBudget);
  document.querySelector("#totalEstimate").textContent = money.format(totals.totalEstimate);
  document.querySelector("#taskProgress").textContent = `${totals.progress}%`;
  document.querySelector("#bestBid").textContent = totals.bestBid
    ? `${totals.bestBid.contractor} ${money.format(totals.bestBid.amount)}`
    : "TBD";
  document.querySelector("#totalSqft").textContent = totals.totalSqft.toLocaleString();
  document.querySelector("#budgetPerSqft").textContent = totals.totalSqft
    ? money.format(totals.totalBudget / totals.totalSqft)
    : "TBD";
  document.querySelector("#materialCosts").textContent = money.format(totals.materialCosts);
  document.querySelector("#suppliesToBuy").textContent = getSuppliesToBuy().length.toLocaleString();

  document.querySelector("#roomProgress").innerHTML = state.rooms
    .map((room) => {
      const roomTasks = state.tasks.filter((task) => task.room === room.name);
      const done = roomTasks.filter((task) => task.status === "Done").length;
      const pct = roomTasks.length ? Math.round((done / roomTasks.length) * 100) : 0;
      return `
        <div class="item-card">
          <div class="item-head">
            <strong>${escapeHtml(room.name)}</strong>
            <span class="pill">${escapeHtml(room.status)}</span>
          </div>
          <p class="small">${money.format(room.budget)} budget - ${Number(room.sqft).toLocaleString()} sq ft - ${escapeHtml(room.duration || "Time TBD")}</p>
          <div class="progress" aria-label="${pct}% complete"><span style="width:${pct}%"></span></div>
        </div>
      `;
    })
    .join("");

  document.querySelector("#upcomingTasks").innerHTML = [...state.tasks]
    .filter((task) => task.status !== "Done")
    .sort((a, b) => taskDate(a).localeCompare(taskDate(b)))
    .slice(0, 5)
    .map((task) => taskTemplate(task, false))
    .join("");

  document.querySelector("#bidSummary").innerHTML = [...state.bids]
    .sort((a, b) => Number(a.amount) - Number(b.amount))
    .map(
      (bid) => `
        <tr>
          <td><strong>${escapeHtml(bid.contractor)}</strong><br><span class="small">${escapeHtml(bid.contact || "No contact yet")}</span></td>
          <td>${money.format(bid.amount)}</td>
          <td>${escapeHtml(bid.timeline)}</td>
          <td>${escapeHtml(bid.included)}</td>
          <td><span class="pill">${escapeHtml(bid.status)}</span></td>
        </tr>
      `
    )
    .join("");
}

function renderRooms() {
  document.querySelector("#roomList").innerHTML = state.rooms.map(roomTemplate).join("");
}

function roomTemplate(room) {
  return `
    <article class="item-card">
      <div class="item-head">
        <div>
          <strong>${escapeHtml(room.name)}</strong>
          <p class="meta">${money.format(room.budget)} budget - ${Number(room.sqft).toLocaleString()} sq ft - ${escapeHtml(room.duration || "Time TBD")}</p>
        </div>
        <span class="pill">${escapeHtml(room.status)}</span>
      </div>
      <div class="row-actions">
        <button data-edit="rooms" data-form="roomForm" data-id="${room.id}">Edit</button>
        <button data-cycle="rooms" data-id="${room.id}">Next status</button>
        <button data-delete="rooms" data-id="${room.id}">Remove</button>
      </div>
    </article>
  `;
}

function renderTasks() {
  document.querySelector("#taskList").innerHTML = [...state.tasks]
    .sort((a, b) => taskDate(a).localeCompare(taskDate(b)))
    .map((task) => taskTemplate(task, true))
    .join("");
}

function taskTemplate(task, showMaterialControls) {
  const isBlocked = task.status === "Blocked";
  const taskMaterials = state.materials.filter((material) => material.taskId === task.id);
  const materialCost = taskMaterials.reduce((sum, material) => sum + Number(material.cost), 0);
  return `
    <article class="item-card">
      <div class="item-head">
        <div>
          <strong>${escapeHtml(task.title)}</strong>
          <p class="meta">${escapeHtml(task.room)} - starts ${escapeHtml(taskDate(task))} - due ${escapeHtml(task.due)} - ${escapeHtml(task.duration || "Time TBD")}</p>
          <p class="meta">${taskMaterials.length} material${taskMaterials.length === 1 ? "" : "s"} - ${money.format(materialCost)}</p>
        </div>
        <span class="pill ${isBlocked ? "warn" : ""}">${escapeHtml(task.status)}</span>
      </div>
      <div class="row-actions">
        <button data-edit="tasks" data-form="taskForm" data-id="${task.id}">Edit</button>
        ${showMaterialControls ? `<button data-toggle-materials="${task.id}">Materials</button>` : ""}
        <button data-cycle="tasks" data-id="${task.id}">Next status</button>
        <button data-delete="tasks" data-id="${task.id}">Remove</button>
      </div>
      ${showMaterialControls && activeMaterialTaskId === task.id ? materialPanel(task, taskMaterials) : ""}
    </article>
  `;
}

function renderCalendar() {
  const today = todayDateString();
  const days = Array.from({ length: 14 }, (_, index) => addDays(today, index));
  const upcoming = getUpcomingTasks(21);
  const supplies = getSuppliesToBuy();

  document.querySelector("#calendarToday").textContent = `Starting today: ${formatDate(today)}`;
  document.querySelector("#calendarGrid").innerHTML = days
    .map((date) => {
      const tasks = state.tasks.filter((task) => task.status !== "Done" && taskDate(task) === date);
      return `
        <article class="calendar-day ${date === today ? "today" : ""}">
          <strong>${formatShortDate(date)}</strong>
          <div class="calendar-items">
            ${
              tasks.length
                ? tasks.map((task) => `<span>${escapeHtml(task.title)}</span>`).join("")
                : `<em>No starts</em>`
            }
          </div>
        </article>
      `;
    })
    .join("");

  document.querySelector("#calendarTaskList").innerHTML = upcoming.length
    ? upcoming.map(calendarTaskTemplate).join("")
    : `<p class="meta">No upcoming tasks scheduled.</p>`;

  document.querySelector("#supplyList").innerHTML = supplies.length
    ? supplies.map(supplyTemplate).join("")
    : `<p class="meta">No supplies need buying before upcoming task starts.</p>`;
}

function calendarTaskTemplate(task) {
  return `
    <article class="item-card compact-card">
      <div class="item-head">
        <div>
          <strong>${escapeHtml(task.title)}</strong>
          <p class="meta">${escapeHtml(task.room)} - starts ${formatDate(taskDate(task))}</p>
        </div>
        <span class="pill">${escapeHtml(task.status)}</span>
      </div>
    </article>
  `;
}

function supplyTemplate(entry) {
  return `
    <article class="item-card compact-card">
      <div class="item-head">
        <div>
          <strong>${escapeHtml(entry.material.item)}</strong>
          <p class="meta">${escapeHtml(entry.material.company)} - for ${escapeHtml(entry.task.title)}</p>
          <p class="meta">Buy before ${formatDate(taskDate(entry.task))}</p>
        </div>
        <span class="pill">${money.format(entry.material.cost)}</span>
      </div>
    </article>
  `;
}

function materialPanel(task, materials) {
  return `
    <div class="material-panel">
      <form class="entry-form material-entry" data-material-form data-task-id="${task.id}">
        <input name="item" placeholder="Material needed" required />
        <input name="company" placeholder="Company / supplier" required />
        <input name="cost" type="number" min="0" step="1" placeholder="Cost" required />
        <select name="status">
          <option>Needed</option>
          <option>Quoted</option>
          <option>Ordered</option>
          <option>Received</option>
        </select>
        <button type="submit">Add material</button>
        <button type="button" class="cancel-edit" data-cancel-material hidden>Cancel edit</button>
      </form>
      <div class="stack">
        ${
          materials.length
            ? materials.map(materialTemplate).join("")
            : `<p class="meta">No materials added for this task yet.</p>`
        }
      </div>
    </div>
  `;
}

function materialTemplate(material) {
  return `
    <div class="material-row">
      <div>
        <strong>${escapeHtml(material.item)}</strong>
        <p class="meta">${escapeHtml(material.company)} - ${escapeHtml(material.status)}</p>
      </div>
      <div class="material-actions">
        <span class="pill">${money.format(material.cost)}</span>
        <button data-edit-material="${material.id}">Edit</button>
        <button data-cycle="materials" data-id="${material.id}">Next status</button>
        <button data-delete="materials" data-id="${material.id}">Remove</button>
      </div>
    </div>
  `;
}

function renderBids() {
  document.querySelector("#bidList").innerHTML = [...state.bids]
    .sort((a, b) => Number(a.amount) - Number(b.amount))
    .map(
      (bid) => `
        <article class="item-card">
          <div class="item-head">
            <div>
              <strong>${escapeHtml(bid.contractor)}</strong>
              <p class="meta">${money.format(bid.amount)} - ${escapeHtml(bid.timeline)}</p>
            </div>
            <span class="pill">${escapeHtml(bid.status)}</span>
          </div>
          <p><strong>Included:</strong> ${escapeHtml(bid.included)}</p>
          <p class="meta"><strong>Exclusions:</strong> ${escapeHtml(bid.exclusions || "None listed")}</p>
          <p class="meta"><strong>Allowance:</strong> ${money.format(bid.allowanceAmount || 0)} - <strong>Materials:</strong> ${yesNoOrTbd(bid.materialsIncluded)} - <strong>Labor:</strong> ${yesNoOrTbd(bid.laborIncluded)} - <strong>Permits:</strong> ${yesNoOrTbd(bid.permitFeesIncluded)}</p>
          <p class="meta"><strong>Bid document:</strong> ${escapeHtml(bid.bidDocumentName || "Not added")} ${bid.bidReceivedDate ? `- received ${escapeHtml(bid.bidReceivedDate)}` : ""}</p>
          ${bid.bidPdfUrl ? `<p class="meta"><a class="doc-link" href="${escapeHtml(safeExternalUrl(bid.bidPdfUrl))}" target="_blank" rel="noopener noreferrer">Open bid PDF</a></p>` : ""}
          <p class="meta"><strong>Notes:</strong> ${escapeHtml(bid.notes || "No notes")}</p>
          <p class="meta"><strong>Contact:</strong> ${escapeHtml(bid.contact || "Not added")}</p>
          <div class="row-actions">
            <button data-edit="bids" data-form="bidForm" data-id="${bid.id}">Edit</button>
            <button data-cycle="bids" data-id="${bid.id}">Next status</button>
            <button data-delete="bids" data-id="${bid.id}">Remove</button>
          </div>
        </article>
      `
    )
    .join("");
}

function renderExpenses() {
  document.querySelector("#expenseList").innerHTML = state.expenses
    .map(
      (expense) => `
        <article class="item-card">
          <div class="item-head">
            <div>
              <strong>${escapeHtml(expense.item)}</strong>
              <p class="meta">${escapeHtml(expense.type)}</p>
            </div>
            <span class="pill">${money.format(expense.amount)}</span>
          </div>
          <div class="row-actions">
            <button data-edit="expenses" data-form="expenseForm" data-id="${expense.id}">Edit</button>
            <button data-cycle="expenses" data-id="${expense.id}">Next type</button>
            <button data-delete="expenses" data-id="${expense.id}">Remove</button>
          </div>
        </article>
      `
    )
    .join("");
}

function renderDecisions() {
  document.querySelector("#decisionList").innerHTML = state.decisions
    .map(
      (decision) => `
        <article class="item-card">
          <div class="item-head">
            <div>
              <strong>${escapeHtml(decision.title)}</strong>
              <p class="meta">Owner: ${escapeHtml(decision.owner)}</p>
            </div>
            <span class="pill">${escapeHtml(decision.status)}</span>
          </div>
          <div class="row-actions">
            <button data-edit="decisions" data-form="decisionForm" data-id="${decision.id}">Edit</button>
            <button data-cycle="decisions" data-id="${decision.id}">Next status</button>
            <button data-delete="decisions" data-id="${decision.id}">Remove</button>
          </div>
        </article>
      `
    )
    .join("");
}

function syncRoomSelect() {
  const select = document.querySelector("#taskRoom");
  const currentValue = select.value;
  select.innerHTML = state.rooms.map((room) => `<option>${escapeHtml(room.name)}</option>`).join("");
  if ([...select.options].some((option) => option.value === currentValue)) {
    select.value = currentValue;
  }
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab, .view").forEach((el) => el.classList.remove("active"));
    tab.classList.add("active");
    document.querySelector(`#${tab.dataset.view}`).classList.add("active");
    document.querySelector("#viewTitle").textContent = tab.textContent;
  });
});

document.querySelectorAll("[data-filter]").forEach((filter) => {
  filter.addEventListener("change", (event) => {
    facilityFilters[event.target.dataset.filter] = event.target.value;
    renderFacilities();
  });
});

document.querySelector("#projectName").addEventListener("input", (event) => {
  state.projectName = event.target.value;
  showSaveStatus("Saving...");
  saveAndRender(false);
});

document.querySelector("#targetDate").addEventListener("input", (event) => {
  state.targetDate = event.target.value;
  showSaveStatus("Saving...");
  saveAndRender(false);
});

document.querySelector("#expectedDuration").addEventListener("input", (event) => {
  state.expectedDuration = event.target.value;
  showSaveStatus("Saving...");
  saveAndRender(false);
});

document.querySelector("#backendUrl").addEventListener("change", (event) => {
  localStorage.setItem(BACKEND_URL_KEY, event.target.value.trim());
  showSyncStatus("Google backend URL saved");
});

document.querySelectorAll("form").forEach((form) => {
  form.addEventListener("input", () => {
    saveDrafts();
    showSaveStatus("Draft saved");
  });

  form.addEventListener("change", () => {
    saveDrafts();
    showSaveStatus("Draft saved");
  });
});

document.querySelector("#roomForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const data = formData(event.target);
  upsert("roomForm", {
    name: data.name,
    budget: Number(data.budget),
    sqft: Number(data.sqft),
    duration: data.duration,
    status: data.status
  });
  saveAndRender();
});

document.querySelector("#taskForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const data = formData(event.target);
  upsert("taskForm", {
    title: data.title,
    room: data.room,
    start: data.start,
    due: data.due,
    duration: data.duration,
    status: data.status
  });
  saveAndRender();
});

document.querySelector("#bidForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const data = formData(event.target);
  const bidValues = normalizeBid({
    contractor: data.contractor,
    amount: Number(data.amount),
    timeline: data.timeline,
    included: data.included,
    exclusions: data.exclusions,
    allowanceAmount: Number(data.allowanceAmount || 0),
    materialsIncluded: data.materialsIncluded,
    laborIncluded: data.laborIncluded,
    permitFeesIncluded: data.permitFeesIncluded,
    bidDocumentName: data.bidDocumentName,
    bidPdfUrl: data.bidPdfUrl,
    bidReceivedDate: data.bidReceivedDate,
    contact: data.contact,
    notes: data.notes,
    status: data.status
  });
  delete bidValues.id;
  upsert("bidForm", bidValues);
  saveAndRender();
});

document.querySelector("#extractBidBtn").addEventListener("click", () => {
  const form = document.querySelector("#bidForm");
  const source = form.elements.namedItem("bidTextSource").value;
  const extracted = extractBidInfo(source);
  Object.entries(extracted).forEach(([key, value]) => {
    if (value === "" || value == null) return;
    const field = form.elements.namedItem(key);
    if (field && !field.value) field.value = value;
  });
  showSaveStatus(Object.keys(extracted).length ? "Bid info extracted" : "No bid info found");
});

document.querySelector("#expenseForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const data = formData(event.target);
  upsert("expenseForm", { item: data.item, amount: Number(data.amount), type: data.type });
  saveAndRender();
});

document.querySelector("#decisionForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const data = formData(event.target);
  upsert("decisionForm", { title: data.title, owner: data.owner, status: data.status });
  saveAndRender();
});

document.body.addEventListener("click", (event) => {
  const cycleTarget = event.target.closest("[data-cycle]");
  const deleteTarget = event.target.closest("[data-delete]");
  const editTarget = event.target.closest("[data-edit]");
  const cancelTarget = event.target.closest("[data-cancel]");
  const materialToggle = event.target.closest("[data-toggle-materials]");
  const materialEdit = event.target.closest("[data-edit-material]");
  const materialCancel = event.target.closest("[data-cancel-material]");
  const facilityReportTarget = event.target.closest("[data-facility-report]");

  if (facilityReportTarget) {
    activeFacilityReport = facilityReportTarget.dataset.facilityReport;
    renderPrintReport();
    window.print();
    activeFacilityReport = "";
  }

  if (materialToggle) {
    activeMaterialTaskId =
      activeMaterialTaskId === materialToggle.dataset.toggleMaterials ? "" : materialToggle.dataset.toggleMaterials;
    renderTasks();
  }

  if (materialEdit) {
    startMaterialEdit(materialEdit.dataset.editMaterial);
  }

  if (materialCancel) {
    resetMaterialForm(materialCancel.closest("[data-material-form]"));
  }

  if (cycleTarget) {
    const collection = cycleTarget.dataset.cycle;
    const item = state[collection].find((entry) => entry.id === cycleTarget.dataset.id);
    const field = collection === "expenses" ? "type" : "status";
    const values = cycles[collection];
    item[field] = values[(values.indexOf(item[field]) + 1) % values.length];
    saveAndRender();
  }

  if (deleteTarget) {
    const collection = deleteTarget.dataset.delete;
    state[collection] = state[collection].filter((entry) => entry.id !== deleteTarget.dataset.id);
    if (collection === "tasks") {
      state.materials = state.materials.filter((material) => material.taskId !== deleteTarget.dataset.id);
      if (activeMaterialTaskId === deleteTarget.dataset.id) activeMaterialTaskId = "";
    }
    clearEditState();
    saveAndRender();
  }

  if (editTarget) {
    startEdit(editTarget.dataset.form, editTarget.dataset.edit, editTarget.dataset.id);
  }

  if (cancelTarget) {
    resetForm(document.querySelector(`#${cancelTarget.dataset.cancel}`));
  }
});

document.body.addEventListener("submit", (event) => {
  const materialForm = event.target.closest("[data-material-form]");
  if (!materialForm) return;

  event.preventDefault();
  const data = formData(materialForm);
  const values = {
    taskId: materialForm.dataset.taskId,
    item: data.item,
    company: data.company,
    cost: Number(data.cost),
    status: data.status
  };

  if (materialForm.dataset.editingId) {
    Object.assign(state.materials.find((material) => material.id === materialForm.dataset.editingId), values);
  } else {
    state.materials.push({ id: crypto.randomUUID(), ...values });
  }

  resetMaterialForm(materialForm);
  saveAndRender();
});

document.querySelector("#printBtn").addEventListener("click", () => {
  renderPrintReport();
  window.print();
});

document.querySelector("#exportBtn").addEventListener("click", () => {
  downloadBackup();
});

document.querySelector("#saveCloudBtn").addEventListener("click", () => {
  saveToGoogle();
});

document.querySelector("#loadCloudBtn").addEventListener("click", () => {
  loadFromGoogle();
});

document.querySelector("#importBtn").addEventListener("click", () => {
  document.querySelector("#importFile").click();
});

document.querySelector("#importFile").addEventListener("change", (event) => {
  const file = event.target.files[0];
  if (!file) return;

  if (/\.(xlsx|xlsm)$/i.test(file.name)) {
    importFacilitiesWorkbook(file).finally(() => {
      event.target.value = "";
    });
    return;
  }

  const reader = new FileReader();
  reader.addEventListener("load", () => {
    try {
      state = normalizeState(JSON.parse(reader.result));
      activeMaterialTaskId = "";
      saveAndRender();
      showSaveStatus("Backup loaded");
    } catch (error) {
      showSaveStatus("Backup could not load");
    }
    event.target.value = "";
  });
  reader.readAsText(file);
});

document.querySelector("#resetBtn").addEventListener("click", () => {
  state = normalizeState(structuredClone(seedData));
  saveAndRender();
});

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function saveDrafts() {
  const drafts = {};
  document.querySelectorAll("form[id]").forEach((form) => {
    if (form.dataset.editingId) return;
    const values = formData(form);
    const hasValue = Object.values(values).some((value) => String(value).trim() !== "");
    if (hasValue) drafts[form.id] = values;
  });
  localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts));
}

function restoreDrafts() {
  const saved = localStorage.getItem(DRAFT_KEY);
  if (!saved) return;

  const drafts = JSON.parse(saved);
  Object.entries(drafts).forEach(([formId, values]) => {
    const form = document.querySelector(`#${formId}`);
    if (!form) return;
    Object.entries(values).forEach(([key, value]) => {
      const field = form.elements.namedItem(key);
      if (field && value) field.value = value;
    });
  });
}

function clearFormDraft(formId) {
  const saved = localStorage.getItem(DRAFT_KEY);
  if (!saved) return;
  const drafts = JSON.parse(saved);
  delete drafts[formId];
  localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts));
}

function downloadBackup() {
  saveState();
  const stamp = todayDateString();
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slugify(state.projectName || "remodel-tracker")}-${stamp}.json`;
  link.click();
  URL.revokeObjectURL(url);
  showSaveStatus("Backup saved");
}

function getBackendUrl() {
  return localStorage.getItem(BACKEND_URL_KEY) || DEFAULT_BACKEND_URL;
}

function showSyncStatus(message, isWarning = false) {
  const status = document.querySelector("#syncStatus");
  if (!status) return;
  status.textContent = message;
  status.classList.toggle("is-saving", !isWarning && message !== "Google sync ready");
  status.classList.toggle("storage-warning", isWarning);
}

async function saveToGoogle() {
  const url = getBackendUrl().trim();
  if (!url) {
    showSyncStatus("Add the Google backend URL first", true);
    return;
  }

  saveState();
  showSyncStatus("Saving to Google...");
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        ...state,
        syncedAt: new Date().toISOString()
      })
    });
    if (!response.ok) throw new Error(`Google returned ${response.status}`);
    showSyncStatus(`Saved to Google ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`);
  } catch (error) {
    showSyncStatus("Google save failed - use Save Backup, or check Apps Script access", true);
  }
}

async function loadFromGoogle() {
  const url = getBackendUrl().trim();
  if (!url) {
    showSyncStatus("Add the Google backend URL first", true);
    return;
  }

  showSyncStatus("Loading from Google...");
  try {
    const response = await fetch(`${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`);
    if (!response.ok) throw new Error(`Google returned ${response.status}`);
    const data = await response.json();
    if (!data || typeof data !== "object") throw new Error("No saved tracker data found");
    state = normalizeState(data);
    activeMaterialTaskId = "";
    saveAndRender();
    showSyncStatus(`Loaded from Google ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`);
  } catch (error) {
    showSyncStatus("Google load failed - check the Web App URL and deployment access", true);
  }
}

function upsert(formId, values) {
  const form = document.querySelector(`#${formId}`);
  const collection = formCollections[formId];
  const id = form.dataset.editingId;

  if (id) {
    const item = state[collection].find((entry) => entry.id === id);
    const previousRoomName = collection === "rooms" ? item.name : "";
    Object.assign(item, values);
    if (collection === "rooms" && previousRoomName !== values.name) {
      state.tasks.forEach((task) => {
        if (task.room === previousRoomName) task.room = values.name;
      });
    }
  } else {
    state[collection].push({ id: crypto.randomUUID(), ...values });
  }

  resetForm(form);
  clearFormDraft(formId);
}

function startEdit(formId, collection, id) {
  const form = document.querySelector(`#${formId}`);
  const item = state[collection].find((entry) => entry.id === id);
  if (!item) return;

  Object.entries(item).forEach(([key, value]) => {
    const field = form.elements.namedItem(key);
    if (field) field.value = value;
  });

  form.dataset.editingId = id;
  form.querySelector("button[type='submit']").textContent = "Save changes";
  form.querySelector(".cancel-edit").hidden = false;
  form.scrollIntoView({ behavior: "smooth", block: "start" });
}

function resetForm(form) {
  form.reset();
  delete form.dataset.editingId;
  form.querySelector("button[type='submit']").textContent = submitText[form.id];
  form.querySelector(".cancel-edit").hidden = true;
  clearFormDraft(form.id);
}

function clearEditState() {
  Object.keys(formCollections).forEach((formId) => resetForm(document.querySelector(`#${formId}`)));
}

function startMaterialEdit(id) {
  const material = state.materials.find((entry) => entry.id === id);
  if (!material) return;

  activeMaterialTaskId = material.taskId;
  renderTasks();

  const form = document.querySelector(`[data-material-form][data-task-id="${material.taskId}"]`);
  form.elements.namedItem("item").value = material.item;
  form.elements.namedItem("company").value = material.company;
  form.elements.namedItem("cost").value = material.cost;
  form.elements.namedItem("status").value = material.status;
  form.dataset.editingId = material.id;
  form.querySelector("button[type='submit']").textContent = "Save material";
  form.querySelector(".cancel-edit").hidden = false;
}

function resetMaterialForm(form) {
  form.reset();
  delete form.dataset.editingId;
  form.querySelector("button[type='submit']").textContent = "Add material";
  form.querySelector(".cancel-edit").hidden = true;
}

function saveAndRender(renderEverything = true) {
  saveState();
  if (renderEverything) {
    render();
  } else {
    renderPrintReport();
  }
}

function verifyStorage() {
  try {
    const testKey = "remodel-tracker-storage-test";
    localStorage.setItem(testKey, "ok");
    localStorage.removeItem(testKey);
  } catch (error) {
    showSaveStatus("Storage blocked - use Save Backup");
  }
}

function showSaveStatus(message) {
  const status = document.querySelector("#saveStatus");
  if (!status) return;
  status.textContent = message;
  status.classList.toggle("is-saving", message !== "Saved");
  status.classList.toggle("storage-warning", message.includes("blocked") || message.includes("could not"));
  clearTimeout(saveStatusTimer);
  if (message !== "Saved" && !status.classList.contains("storage-warning")) {
    saveStatusTimer = setTimeout(() => showSaveStatus("Saved"), 1200);
  }
}

function getTotals() {
  const totalBudget = state.rooms.reduce((sum, room) => sum + Number(room.budget), 0);
  const totalSqft = state.rooms.reduce((sum, room) => sum + Number(room.sqft || 0), 0);
  const totalEstimate = state.expenses.reduce((sum, expense) => sum + Number(expense.amount), 0);
  const materialCosts = state.materials.reduce((sum, material) => sum + Number(material.cost), 0);
  const doneTasks = state.tasks.filter((task) => task.status === "Done").length;
  const progress = state.tasks.length ? Math.round((doneTasks / state.tasks.length) * 100) : 0;
  const bestBid = [...state.bids].sort((a, b) => Number(a.amount) - Number(b.amount))[0];
  return { totalBudget, totalSqft, totalEstimate, materialCosts, progress, bestBid };
}

function getUpcomingTasks(dayCount) {
  const today = todayDateString();
  const end = addDays(today, dayCount);
  return [...state.tasks]
    .filter((task) => task.status !== "Done" && taskDate(task) >= today && taskDate(task) <= end)
    .sort((a, b) => taskDate(a).localeCompare(taskDate(b)));
}

function getSuppliesToBuy() {
  const today = todayDateString();
  return state.materials
    .map((material) => ({
      material,
      task: state.tasks.find((task) => task.id === material.taskId)
    }))
    .filter(({ material, task }) => {
      if (!task || task.status === "Done") return false;
      const stillNeedsPurchase = ["Needed", "Quoted"].includes(material.status);
      return stillNeedsPurchase && taskDate(task) >= today;
    })
    .sort((a, b) => taskDate(a.task).localeCompare(taskDate(b.task)));
}

function taskDate(task) {
  return task.start || task.due || todayDateString();
}

function todayDateString() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function addDays(dateString, days) {
  const date = new Date(`${dateString}T00:00:00`);
  date.setDate(date.getDate() + days);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function formatDate(dateString) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function formatShortDate(dateString) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric"
  });
}

function slugify(value) {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function renderPrintReport() {
  if (activeFacilityReport) {
    document.querySelector("#printReport").innerHTML = facilityReportHtml(activeFacilityReport);
    return;
  }

  const totals = getTotals();
  const supplies = getSuppliesToBuy();

  document.querySelector("#printReport").innerHTML = `
    <h1>${escapeHtml(state.projectName || "Remodel Project")}</h1>
    <p><strong>Target finish:</strong> ${escapeHtml(state.targetDate || "TBD")}</p>
    <p><strong>Expected time to finish:</strong> ${escapeHtml(state.expectedDuration || "TBD")}</p>
    <div class="print-grid">
      <div class="print-stat"><span>Total budget</span><strong>${money.format(totals.totalBudget)}</strong></div>
      <div class="print-stat"><span>Estimated spend</span><strong>${money.format(totals.totalEstimate)}</strong></div>
      <div class="print-stat"><span>Tasks complete</span><strong>${totals.progress}%</strong></div>
      <div class="print-stat"><span>Best bid</span><strong>${totals.bestBid ? `${escapeHtml(totals.bestBid.contractor)} ${money.format(totals.bestBid.amount)}` : "TBD"}</strong></div>
      <div class="print-stat"><span>Total sq ft</span><strong>${totals.totalSqft.toLocaleString()}</strong></div>
      <div class="print-stat"><span>Budget / sq ft</span><strong>${totals.totalSqft ? money.format(totals.totalBudget / totals.totalSqft) : "TBD"}</strong></div>
      <div class="print-stat"><span>Material costs</span><strong>${money.format(totals.materialCosts)}</strong></div>
    </div>
    ${printTable("Rooms", ["Room", "Budget", "Sq ft", "Cost / sq ft", "Expected time", "Status"], state.rooms.map((room) => [room.name, money.format(room.budget), Number(room.sqft || 0).toLocaleString(), room.sqft ? money.format(Number(room.budget) / Number(room.sqft)) : "TBD", room.duration || "TBD", room.status]))}
    ${printTable("Tasks", ["Task", "Room", "Start", "Due", "Expected time", "Status"], state.tasks.map((task) => [task.title, task.room, taskDate(task), task.due, task.duration || "TBD", task.status]))}
    ${printTable("Buy Before Start", ["Task", "Start", "Supply", "Company", "Cost", "Status"], supplies.map(({ task, material }) => [task.title, taskDate(task), material.item, material.company, money.format(material.cost), material.status]))}
    ${printTable("Materials", ["Task", "Material", "Company", "Cost", "Status"], state.materials.map((material) => [getTaskTitle(material.taskId), material.item, material.company, money.format(material.cost), material.status]))}
    ${printTable("Contractor Bids", ["Contractor", "Bid", "Timeline", "Included", "Exclusions", "Allowance", "Materials", "Labor", "Permits", "Document", "PDF Link", "Contact", "Status", "Notes"], state.bids.map((bid) => [bid.contractor, money.format(bid.amount), bid.timeline, bid.included, bid.exclusions || "None listed", money.format(bid.allowanceAmount || 0), yesNoOrTbd(bid.materialsIncluded), yesNoOrTbd(bid.laborIncluded), yesNoOrTbd(bid.permitFeesIncluded), bid.bidDocumentName || "", bid.bidPdfUrl || "", bid.contact || "Not added", bid.status, bid.notes || ""]))}
    ${printTable("Budget", ["Item", "Amount", "Type"], state.expenses.map((expense) => [expense.item, money.format(expense.amount), expense.type]))}
    ${printTable("Decisions", ["Decision", "Owner", "Status"], state.decisions.map((decision) => [decision.title, decision.owner, decision.status]))}
    ${facilityReportHtml("summary", false)}
  `;
}

function facilityReportHtml(reportType, includeTitle = true) {
  const stats = getFacilitiesStats();
  const heading = includeTitle ? `<h1>${escapeHtml(state.projectName || "Remodel Project")} Facilities Report</h1>` : "";
  if (reportType === "monthly") {
    const month = todayDateString().slice(0, 7);
    const rows = state.maintenanceCalendar.filter((item) => String(item.date).startsWith(month));
    return `
      ${heading}
      ${printTable("Monthly Facilities Report", ["Date", "Task", "Frequency", "Location", "Category", "Status", "Notes"], rows.map((item) => [item.date, item.task, item.frequency, item.location, item.category, item.status, item.notes]))}
      ${printTable("Facilities Instructions", ["Topic", "Instruction"], state.facilitiesInstructions.map((item) => [item.topic, item.instruction]))}
    `;
  }
  if (reportType === "openIssues") {
    return `
      ${heading}
      ${printTable("Open Issues Report", ["Type", "Date / Location", "Issue", "Status", "Notes"], [
        ...stats.overdue.map((item) => ["Overdue maintenance", item.date, item.task, item.status, item.notes]),
        ...stats.openRepairs.map((item) => ["Repair", item.date || item.areaSystemVehicle, item.issue, item.status, item.notes]),
        ...stats.walkthroughIssues.map((item) => ["Walkthrough", item.location, item.itemToInspect, item.status, item.notesFollowUp])
      ])}
    `;
  }
  if (reportType === "fleet") {
    return `
      ${heading}
      ${printTable("Fleet Report", ["Vehicle", "Type", "Plate / VIN", "Current Mileage", "Oil Change", "Tire Rotation", "Last Service", "Status", "Notes"], state.fleetVehicles.map((item) => [item.vehicle, item.type, item.plateVin, formatNumber(item.currentMileage), `${formatNumber(item.lastOilChangeMileage)} / ${item.nextOilChangeDue}`, `${item.lastTireRotation} / ${item.nextTireRotationDue}`, item.lastServiceDate, item.status, item.notes]))}
      ${printTable("Fleet Schedule", ["Frequency", "Task", "Applies To", "Suggested Timing", "Wear / Tear Items", "Trigger", "Assigned To", "Notes"], state.fleetSchedule.map((item) => [item.frequency, item.task, item.appliesTo, item.suggestedTiming, item.wearTearItems, item.trigger, item.assignedTo, item.notes]))}
      ${printTable("Mileage Log", ["Date", "Vehicle", "Start", "End", "Miles Driven", "Driver", "Notes"], state.mileageLog.map((item) => [item.date, item.vehicle, formatNumber(item.startMileage), formatNumber(item.endMileage), formatNumber(item.milesDriven), item.driverInitials, item.notes]))}
    `;
  }
  if (reportType === "walkthrough") {
    return `
      ${heading}
      ${printTable("Walkthrough Report", ["Location", "Check Area", "Item to Inspect", "Status", "Notes / Follow-up"], state.walkthroughChecklist.map((item) => [item.location, item.checkArea, item.itemToInspect, item.status, item.notesFollowUp]))}
    `;
  }
  return `
    <h2>Facilities Summary</h2>
    <div class="print-grid">
      <div class="print-stat"><span>Scheduled this week</span><strong>${stats.thisWeek.length}</strong></div>
      <div class="print-stat"><span>Overdue tasks</span><strong>${stats.overdue.length}</strong></div>
      <div class="print-stat"><span>Open repairs</span><strong>${stats.openRepairs.length}</strong></div>
      <div class="print-stat"><span>Fleet items due</span><strong>${stats.fleetDue.length}</strong></div>
      <div class="print-stat"><span>Walkthrough issues</span><strong>${stats.walkthroughIssues.length}</strong></div>
      <div class="print-stat"><span>Completed this month</span><strong>${stats.completedThisMonth.length}</strong></div>
    </div>
    ${printTable("Maintenance Calendar", ["Date", "Task", "Frequency", "Location", "Category", "Status"], state.maintenanceCalendar.slice(0, 80).map((item) => [item.date, item.task, item.frequency, item.location, item.category, item.status]))}
  `;
}

function getTaskTitle(taskId) {
  return state.tasks.find((task) => task.id === taskId)?.title || "Unassigned task";
}

function renderFacilities() {
  renderFacilityFilterOptions();
  renderFacilitiesDashboard();
  renderMaintenanceCalendar();
  renderRecurringMaintenance();
  renderFleet();
  renderMileageLog();
  renderRepairLog();
  renderWalkthroughChecklist();
}

function renderFacilityFilterOptions() {
  setFilterOptions("#maintenanceLocationFilter", state.maintenanceCalendar.map((item) => item.location), facilityFilters.maintenanceLocation, "All locations");
  setFilterOptions("#maintenanceFrequencyFilter", state.maintenanceCalendar.map((item) => item.frequency), facilityFilters.maintenanceFrequency, "All frequencies");
  setFilterOptions("#maintenanceStatusFilter", state.maintenanceCalendar.map((item) => item.status), facilityFilters.maintenanceStatus, "All statuses");
  setFilterOptions("#recurringLocationFilter", state.recurringMaintenance.map((item) => item.locationArea), facilityFilters.recurringLocation, "All locations");
  setFilterOptions("#recurringFrequencyFilter", state.recurringMaintenance.map((item) => item.frequency), facilityFilters.recurringFrequency, "All frequencies");
  setFilterOptions("#recurringAssignedFilter", state.recurringMaintenance.map((item) => item.assignedTo), facilityFilters.recurringAssigned, "All assigned");
  setFilterOptions("#fleetVehicleFilter", [...state.fleetVehicles.map((item) => item.vehicle), ...state.fleetSchedule.map((item) => item.appliesTo)], facilityFilters.fleetVehicle, "All vehicles");
  setFilterOptions("#fleetStatusFilter", state.fleetVehicles.map((item) => item.status), facilityFilters.fleetStatus, "All statuses");
  setFilterOptions("#mileageVehicleFilter", state.mileageLog.map((item) => item.vehicle), facilityFilters.mileageVehicle, "All vehicles");
  setFilterOptions("#repairStatusFilter", state.repairLog.map((item) => item.status), facilityFilters.repairStatus, "All statuses");
  setFilterOptions("#walkthroughLocationFilter", state.walkthroughChecklist.map((item) => item.location), facilityFilters.walkthroughLocation, "All locations");
  setFilterOptions("#walkthroughStatusFilter", state.walkthroughChecklist.map((item) => item.status), facilityFilters.walkthroughStatus, "All statuses");
}

function setFilterOptions(selector, values, selected, label) {
  const select = document.querySelector(selector);
  if (!select) return;
  const unique = [...new Set(values.filter(Boolean).map(String))].sort((a, b) => a.localeCompare(b));
  select.innerHTML = `<option value="">${escapeHtml(label)}</option>${unique.map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join("")}`;
  select.value = unique.includes(selected) ? selected : "";
}

function renderFacilitiesDashboard() {
  const stats = getFacilitiesStats();
  setText("#facilityWeekTasks", stats.thisWeek.length.toLocaleString());
  setText("#facilityOverdueTasks", stats.overdue.length.toLocaleString());
  setText("#facilityOpenRepairs", stats.openRepairs.length.toLocaleString());
  setText("#facilityFleetDue", stats.fleetDue.length.toLocaleString());
  setText("#facilityWalkthroughIssues", stats.walkthroughIssues.length.toLocaleString());
  setText("#facilityCompletedMonth", stats.completedThisMonth.length.toLocaleString());
  document.querySelector("#facilityWeekList").innerHTML = stats.thisWeek.length
    ? stats.thisWeek.slice(0, 8).map(facilityTaskCard).join("")
    : `<p class="meta">No scheduled facilities tasks this week.</p>`;
}

function facilityTaskCard(item) {
  return `
    <article class="item-card compact-card">
      <div class="item-head">
        <div>
          <strong>${escapeHtml(item.task)}</strong>
          <p class="meta">${escapeHtml(formatDate(item.date))} - ${escapeHtml(item.location || "No location")} - ${escapeHtml(item.frequency || "No frequency")}</p>
        </div>
        <span class="pill">${escapeHtml(item.status)}</span>
      </div>
    </article>
  `;
}

function renderMaintenanceCalendar() {
  const rows = state.maintenanceCalendar
    .filter((item) => !facilityFilters.maintenanceLocation || item.location === facilityFilters.maintenanceLocation)
    .filter((item) => !facilityFilters.maintenanceFrequency || item.frequency === facilityFilters.maintenanceFrequency)
    .filter((item) => !facilityFilters.maintenanceStatus || item.status === facilityFilters.maintenanceStatus)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));

  document.querySelector("#maintenanceCalendarList").innerHTML = rows.length
    ? rows.map((item) => `
      <tr>
        <td>${escapeHtml(item.date || "")}</td>
        <td><strong>${escapeHtml(item.task)}</strong></td>
        <td>${escapeHtml(item.frequency || "")}</td>
        <td>${escapeHtml(item.location || "")}</td>
        <td>${escapeHtml(item.category || "")}</td>
        <td><span class="pill">${escapeHtml(item.status)}</span></td>
        <td>${escapeHtml(item.notes || "")}</td>
        <td class="table-actions"><button data-cycle="maintenanceCalendar" data-id="${item.id}">Next status</button></td>
      </tr>
    `).join("")
    : `<tr><td colspan="8">No maintenance calendar items found.</td></tr>`;
}

function renderRecurringMaintenance() {
  const rows = state.recurringMaintenance
    .filter((item) => !facilityFilters.recurringLocation || item.locationArea === facilityFilters.recurringLocation)
    .filter((item) => !facilityFilters.recurringFrequency || item.frequency === facilityFilters.recurringFrequency)
    .filter((item) => !facilityFilters.recurringAssigned || item.assignedTo === facilityFilters.recurringAssigned);

  document.querySelector("#recurringMaintenanceList").innerHTML = rows.length
    ? rows.map((item) => `<tr><td>${escapeHtml(item.frequency)}</td><td>${escapeHtml(item.locationArea)}</td><td><strong>${escapeHtml(item.task)}</strong></td><td>${escapeHtml(item.assignedTo)}</td><td>${escapeHtml(item.timing)}</td><td>${escapeHtml(item.notes)}</td></tr>`).join("")
    : `<tr><td colspan="6">No recurring maintenance rows found.</td></tr>`;
}

function renderFleet() {
  const scheduleRows = state.fleetSchedule
    .filter((item) => !facilityFilters.fleetVehicle || item.appliesTo === facilityFilters.fleetVehicle);
  const vehicleRows = state.fleetVehicles
    .filter((item) => !facilityFilters.fleetVehicle || item.vehicle === facilityFilters.fleetVehicle)
    .filter((item) => !facilityFilters.fleetStatus || item.status === facilityFilters.fleetStatus);

  document.querySelector("#fleetScheduleList").innerHTML = scheduleRows.length
    ? scheduleRows.map((item) => `<tr><td>${escapeHtml(item.frequency)}</td><td><strong>${escapeHtml(item.task)}</strong></td><td>${escapeHtml(item.appliesTo)}</td><td>${escapeHtml(item.suggestedTiming)}</td><td>${escapeHtml(item.wearTearItems)}</td><td>${escapeHtml(item.trigger)}</td><td>${escapeHtml(item.assignedTo)}</td><td>${escapeHtml(item.notes)}</td></tr>`).join("")
    : `<tr><td colspan="8">No fleet schedule rows found.</td></tr>`;

  document.querySelector("#fleetVehicleList").innerHTML = vehicleRows.length
    ? vehicleRows.map((item) => `<tr><td><strong>${escapeHtml(item.vehicle)}</strong></td><td>${escapeHtml(item.type)}</td><td>${escapeHtml(item.plateVin)}</td><td>${formatNumber(item.currentMileage)}</td><td>${formatNumber(item.lastOilChangeMileage)} / ${escapeHtml(item.nextOilChangeDue)}</td><td>${escapeHtml(item.lastTireRotation)} / ${escapeHtml(item.nextTireRotationDue)}</td><td>${escapeHtml(item.lastServiceDate)}</td><td><span class="pill ${isDueText(item.status) ? "warn" : ""}">${escapeHtml(item.status)}</span></td><td>${escapeHtml(item.notes)}</td></tr>`).join("")
    : `<tr><td colspan="9">No fleet vehicles found.</td></tr>`;
}

function renderMileageLog() {
  const rows = state.mileageLog
    .filter((item) => !facilityFilters.mileageVehicle || item.vehicle === facilityFilters.mileageVehicle)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));

  document.querySelector("#mileageLogList").innerHTML = rows.length
    ? rows.map((item) => `<tr><td>${escapeHtml(item.date)}</td><td><strong>${escapeHtml(item.vehicle)}</strong></td><td>${formatNumber(item.startMileage)}</td><td>${formatNumber(item.endMileage)}</td><td>${formatNumber(item.milesDriven)}</td><td>${escapeHtml(item.driverInitials)}</td><td>${escapeHtml(item.notes)}</td></tr>`).join("")
    : `<tr><td colspan="7">No mileage log rows found.</td></tr>`;
}

function renderRepairLog() {
  const rows = state.repairLog
    .filter((item) => !facilityFilters.repairStatus || item.status === facilityFilters.repairStatus)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));

  document.querySelector("#repairLogList").innerHTML = rows.length
    ? rows.map((item) => `<tr><td>${escapeHtml(item.date)}</td><td>${escapeHtml(item.areaSystemVehicle)}</td><td><strong>${escapeHtml(item.issue)}</strong></td><td>${escapeHtml(item.actionTaken)}</td><td>${escapeHtml(item.contractorVendor)}</td><td>${money.format(item.cost || 0)}</td><td><span class="pill ${isOpenStatus(item.status) ? "warn" : ""}">${escapeHtml(item.status)}</span></td><td>${escapeHtml(item.followUpDate)}</td><td>${escapeHtml(item.notes)}</td></tr>`).join("")
    : `<tr><td colspan="9">No repair log rows found.</td></tr>`;
}

function renderWalkthroughChecklist() {
  const rows = state.walkthroughChecklist
    .filter((item) => !facilityFilters.walkthroughLocation || item.location === facilityFilters.walkthroughLocation)
    .filter((item) => !facilityFilters.walkthroughStatus || item.status === facilityFilters.walkthroughStatus);

  document.querySelector("#walkthroughChecklistList").innerHTML = rows.length
    ? rows.map((item) => `<tr><td>${escapeHtml(item.location)}</td><td>${escapeHtml(item.checkArea)}</td><td><strong>${escapeHtml(item.itemToInspect)}</strong></td><td><span class="pill ${isOpenStatus(item.status) ? "warn" : ""}">${escapeHtml(item.status)}</span></td><td>${escapeHtml(item.notesFollowUp)}</td></tr>`).join("")
    : `<tr><td colspan="5">No walkthrough checklist rows found.</td></tr>`;
}

function getFacilitiesStats() {
  const today = todayDateString();
  const weekEnd = addDays(today, 7);
  const monthStart = today.slice(0, 8) + "01";
  const thisWeek = state.maintenanceCalendar.filter((item) => item.date >= today && item.date <= weekEnd && item.status !== "Complete");
  const overdue = state.maintenanceCalendar.filter((item) => item.date && item.date < today && item.status !== "Complete");
  const openRepairs = state.repairLog.filter((item) => isOpenStatus(item.status));
  const fleetDue = state.fleetVehicles.filter((item) => isDueText(`${item.status} ${item.nextOilChangeDue} ${item.nextTireRotationDue} ${item.notes}`));
  const walkthroughIssues = state.walkthroughChecklist.filter((item) => isOpenStatus(item.status) || item.notesFollowUp);
  const completedThisMonth = state.maintenanceCalendar.filter((item) => item.status === "Complete" && item.date >= monthStart && item.date <= today);
  return { thisWeek, overdue, openRepairs, fleetDue, walkthroughIssues, completedThisMonth };
}

async function importFacilitiesWorkbook(file) {
  try {
    const workbook = await readXlsxWorkbook(file);
    const imported = mapFacilitiesWorkbook(workbook);
    state.maintenanceCalendar = imported.maintenanceCalendar;
    state.recurringMaintenance = imported.recurringMaintenance;
    state.fleetSchedule = imported.fleetSchedule;
    state.fleetVehicles = imported.fleetVehicles;
    state.mileageLog = imported.mileageLog;
    state.repairLog = imported.repairLog;
    state.walkthroughChecklist = imported.walkthroughChecklist;
    state.facilitiesInstructions = imported.facilitiesInstructions;
    saveAndRender();
    showSaveStatus("Facilities workbook imported");
  } catch (error) {
    console.error(error);
    showSaveStatus("Excel import could not load");
  }
}

function mapFacilitiesWorkbook(workbook) {
  const data = {
    maintenanceCalendar: [],
    recurringMaintenance: [],
    fleetSchedule: [],
    fleetVehicles: [],
    mileageLog: [],
    repairLog: [],
    walkthroughChecklist: [],
    facilitiesInstructions: []
  };

  Object.entries(workbook).forEach(([sheetName, rows]) => {
    if (isMonthlySheet(sheetName)) {
      data.maintenanceCalendar.push(...parseMonthlyCalendarSheet(sheetName, rows));
    }
  });

  data.recurringMaintenance = rowsToObjects(workbook["Recurring Schedule"] || [], {
    frequency: ["frequency"],
    locationArea: ["location", "area", "location area", "location/area"],
    task: ["task", "maintenance task"],
    assignedTo: ["assigned", "assigned to", "owner"],
    timing: ["timing", "suggested timing", "when"],
    notes: ["notes", "comments"]
  }).map(normalizeRecurringMaintenanceItem);

  data.fleetSchedule = rowsToObjects(workbook["Fleet Schedule"] || [], {
    frequency: ["frequency"],
    task: ["task"],
    appliesTo: ["applies to", "vehicle", "type"],
    suggestedTiming: ["suggested timing", "timing"],
    wearTearItems: ["wear", "wear tear", "wear/tear items", "wear tear items"],
    trigger: ["trigger"],
    assignedTo: ["assigned", "assigned to"],
    notes: ["notes"]
  }).map(normalizeFleetScheduleItem);

  data.fleetVehicles = rowsToObjects(workbook["Fleet Master"] || [], {
    vehicle: ["vehicle", "name"],
    type: ["type"],
    plateVin: ["plate", "vin", "plate/vin", "plate vin"],
    currentMileage: ["current mileage", "mileage"],
    lastOilChangeMileage: ["last oil change", "last oil change mileage"],
    nextOilChangeDue: ["next oil change", "next oil change due"],
    lastTireRotation: ["last tire rotation"],
    nextTireRotationDue: ["next tire rotation", "next tire rotation due"],
    lastServiceDate: ["last service", "last service date"],
    status: ["status"],
    notes: ["notes"]
  }).map(normalizeFleetVehicleItem);

  data.mileageLog = rowsToObjects(workbook["Mileage Log"] || [], {
    date: ["date"],
    vehicle: ["vehicle"],
    startMileage: ["start", "start mileage"],
    endMileage: ["end", "end mileage"],
    milesDriven: ["miles", "miles driven"],
    driverInitials: ["driver", "driver initials", "initials"],
    notes: ["notes"]
  }).map(normalizeMileageLogItem);

  data.repairLog = rowsToObjects(workbook["Repair Log"] || [], {
    date: ["date"],
    areaSystemVehicle: ["area", "system", "vehicle", "area/system/vehicle", "area system vehicle"],
    issue: ["issue", "problem"],
    actionTaken: ["action", "action taken"],
    contractorVendor: ["contractor", "vendor", "contractor/vendor"],
    cost: ["cost"],
    status: ["status"],
    followUpDate: ["follow", "follow-up", "follow up date", "follow-up date"],
    notes: ["notes"]
  }).map(normalizeRepairLogItem);

  data.walkthroughChecklist = rowsToObjects(workbook["Walkthrough Checklist"] || [], {
    location: ["location"],
    checkArea: ["check area", "area"],
    itemToInspect: ["item", "item to inspect", "inspect"],
    status: ["status"],
    notesFollowUp: ["notes", "follow", "notes/follow-up", "notes follow up"]
  }).map(normalizeWalkthroughItem);

  data.facilitiesInstructions = rowsToObjects(workbook["Instructions"] || [], {
    topic: ["topic", "section"],
    instruction: ["instruction", "instructions", "details"]
  }).map(normalizeFacilityInstruction);

  return data;
}

function parseMonthlyCalendarSheet(sheetName, rows) {
  const monthDate = monthFromSheetName(sheetName);
  if (!monthDate) return [];
  const items = [];
  rows.flat().forEach((cell) => {
    const text = String(cell || "").trim();
    const match = text.match(/^(\d{1,2})(?:\s+|[\r\n]+)([\s\S]+)/);
    if (!match) return;
    const day = Number(match[1]);
    if (!day) return;
    const date = `${monthDate.year}-${String(monthDate.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    splitBulletTasks(match[2]).forEach((task) => {
      items.push(normalizeMaintenanceCalendarItem({
        date,
        task,
        frequency: inferFrequency(task),
        location: inferLocation(task),
        category: inferCategory(task),
        status: "Scheduled",
        notes: ""
      }));
    });
  });
  return items;
}

function splitBulletTasks(value) {
  return String(value)
    .split(/\r?\n|•|·|‣|▪|-\s+/)
    .map((entry) => entry.replace(/^[*-]\s*/, "").trim())
    .filter(Boolean);
}

function rowsToObjects(rows, fieldMap) {
  const headerIndex = rows.findIndex((row) => row.filter(Boolean).length >= 2);
  if (headerIndex === -1) return [];
  const headers = rows[headerIndex].map(normalizeHeader);
  return rows.slice(headerIndex + 1)
    .filter((row) => row.some((cell) => String(cell || "").trim()))
    .map((row) => {
      const object = {};
      Object.entries(fieldMap).forEach(([field, aliases]) => {
        const index = headers.findIndex((header) => aliases.some((alias) => header.includes(normalizeHeader(alias))));
        object[field] = index >= 0 ? row[index] || "" : "";
      });
      return object;
    });
}

async function readXlsxWorkbook(file) {
  const entries = await unzipXlsx(await file.arrayBuffer());
  const xml = (name) => entries[name] || entries[name.replace(/^\//, "")] || "";
  const sharedStrings = parseSharedStrings(xml("xl/sharedStrings.xml"));
  const workbookXml = parseXml(xml("xl/workbook.xml"));
  const relsXml = parseXml(xml("xl/_rels/workbook.xml.rels"));
  const rels = {};
  [...relsXml.querySelectorAll("Relationship")].forEach((rel) => {
    rels[rel.getAttribute("Id")] = `xl/${rel.getAttribute("Target").replace(/^\/?xl\//, "")}`;
  });
  const workbook = {};
  [...workbookXml.querySelectorAll("sheet")].forEach((sheet) => {
    const name = sheet.getAttribute("name");
    const relId = sheet.getAttribute("r:id") || sheet.getAttribute("id");
    const path = rels[relId];
    if (name && path && xml(path)) workbook[name] = parseSheet(xml(path), sharedStrings);
  });
  return workbook;
}

async function unzipXlsx(buffer) {
  const bytes = new Uint8Array(buffer);
  const entries = {};
  const eocd = findEndOfCentralDirectory(bytes);
  if (eocd < 0) throw new Error("Excel file is missing a ZIP directory.");
  const entryCount = readUint16(bytes, eocd + 10);
  let centralOffset = readUint32(bytes, eocd + 16);
  for (let index = 0; index < entryCount; index += 1) {
    if (readUint32(bytes, centralOffset) !== 0x02014b50) break;
    const compression = readUint16(bytes, centralOffset + 10);
    const compressedSize = readUint32(bytes, centralOffset + 20);
    const fileNameLength = readUint16(bytes, centralOffset + 28);
    const extraLength = readUint16(bytes, centralOffset + 30);
    const commentLength = readUint16(bytes, centralOffset + 32);
    const localOffset = readUint32(bytes, centralOffset + 42);
    const name = decodeBytes(bytes.slice(centralOffset + 46, centralOffset + 46 + fileNameLength));
    const localNameLength = readUint16(bytes, localOffset + 26);
    const localExtraLength = readUint16(bytes, localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const data = bytes.slice(dataStart, dataStart + compressedSize);
    if (!name.endsWith("/")) {
      entries[name] = compression === 0 ? decodeBytes(data) : decodeBytes(await inflateRaw(data));
    }
    centralOffset += 46 + fileNameLength + extraLength + commentLength;
  }
  return entries;
}

function findEndOfCentralDirectory(bytes) {
  for (let offset = bytes.length - 22; offset >= 0; offset -= 1) {
    if (readUint32(bytes, offset) === 0x06054b50) return offset;
  }
  return -1;
}

async function inflateRaw(data) {
  if (!("DecompressionStream" in window)) throw new Error("This browser cannot decompress Excel files offline.");
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function parseSharedStrings(xmlText) {
  if (!xmlText) return [];
  return [...parseXml(xmlText).querySelectorAll("si")].map((item) => [...item.querySelectorAll("t")].map((t) => t.textContent).join(""));
}

function parseSheet(xmlText, sharedStrings) {
  const xmlDoc = parseXml(xmlText);
  const rows = [];
  [...xmlDoc.querySelectorAll("row")].forEach((row) => {
    const values = [];
    [...row.querySelectorAll("c")].forEach((cell) => {
      const ref = cell.getAttribute("r") || "";
      const index = columnIndex(ref.replace(/\d+/g, ""));
      values[index] = cellValue(cell, sharedStrings);
    });
    rows.push(values.map((value) => value ?? ""));
  });
  return rows;
}

function cellValue(cell, sharedStrings) {
  const type = cell.getAttribute("t");
  if (type === "inlineStr") return cell.querySelector("is t")?.textContent || "";
  const value = cell.querySelector("v")?.textContent || "";
  if (type === "s") return sharedStrings[Number(value)] || "";
  return value;
}

function parseXml(xmlText) {
  return new DOMParser().parseFromString(xmlText, "application/xml");
}

function readUint16(bytes, offset) {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function readUint32(bytes, offset) {
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
}

function decodeBytes(bytes) {
  return new TextDecoder("utf-8").decode(bytes);
}

function columnIndex(column) {
  return [...column].reduce((sum, char) => sum * 26 + char.charCodeAt(0) - 64, 0) - 1;
}

function isMonthlySheet(name) {
  return Boolean(monthFromSheetName(name));
}

function monthFromSheetName(name) {
  const match = String(name).match(/^(May|Jun|June|Jul|July|Aug|August|Sep|Sept|September|Oct|October|Nov|November|Dec|December|Jan|January|Feb|February|Mar|March|Apr|April)\s+20(26|27)$/i);
  if (!match) return null;
  const monthNames = { may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12, jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4 };
  return { month: monthNames[match[1].toLowerCase()], year: Number(`20${match[2]}`) };
}

function inferFrequency(task) {
  const match = String(task).trim().match(/^(Daily|Weekly|Monthly|Quarterly|Semi-Annual|Semi Annual|Annual)\b/i);
  return match ? match[1].replace("Semi Annual", "Semi-Annual") : "";
}

function inferLocation(task) {
  const withoutFrequency = String(task).trim().replace(/^(Daily|Weekly|Monthly|Quarterly|Semi-Annual|Semi Annual|Annual)\b[:\s-]*/i, "");
  const locations = ["Cold Storage/Plumbing", "Cold Storage", "Ventilation", "Valley", "Francis", "Kitchen", "Fleet", "EV", "Plumbing", "Warehouse", "Office"];
  const found = locations.find((location) => withoutFrequency.toLowerCase().startsWith(location.toLowerCase()));
  return found || "";
}

function inferCategory(task) {
  const value = String(task).toLowerCase();
  if (value.includes("vehicle") || value.includes("fleet") || value.includes("oil") || value.includes("tire")) return "Fleet";
  if (value.includes("clean") || value.includes("sanitize")) return "Cleaning";
  if (value.includes("inspect") || value.includes("check")) return "Inspection";
  if (value.includes("plumb") || value.includes("cold storage")) return "Facilities";
  if (value.includes("ev") || value.includes("electrical")) return "Electrical";
  if (value.includes("ventilation") || value.includes("hvac")) return "HVAC";
  return "Maintenance";
}

function normalizeHeader(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function normalizeDateValue(value) {
  if (value == null || value === "") return "";
  if (typeof value === "number" || /^\d+(\.\d+)?$/.test(String(value))) {
    const serial = Number(value);
    if (serial > 25000 && serial < 60000) {
      const date = new Date(Date.UTC(1899, 11, 30 + serial));
      return date.toISOString().slice(0, 10);
    }
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString().slice(0, 10);
}

function toNumberOrBlank(value) {
  return value === "" || value == null ? "" : Number(value);
}

function calculateMilesDriven(startMileage, endMileage) {
  return startMileage !== "" && endMileage !== "" ? Math.max(0, Number(endMileage) - Number(startMileage)) : "";
}

function formatNumber(value) {
  return value === "" || value == null || Number.isNaN(Number(value)) ? "" : Number(value).toLocaleString();
}

function extractBidInfo(source) {
  const text = String(source || "").replace(/\u00a0/g, " ");
  if (!text.trim()) return {};
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const amount = extractBidAmount(text);
  const timeline = extractTimeline(text);
  const allowanceAmount = extractAllowanceAmount(text);
  const included = extractSection(lines, ["included", "includes", "scope of work", "scope included", "work included"]);
  const exclusions = extractSection(lines, ["excluded", "exclusions", "not included", "does not include"]);
  const notes = extractSection(lines, ["notes", "clarifications", "assumptions", "conditions"]);
  const date = extractDate(text);
  return removeBlankFields({
    amount,
    timeline,
    allowanceAmount,
    included,
    exclusions,
    materialsIncluded: inferIncludedFlag(text, "material"),
    laborIncluded: inferIncludedFlag(text, "labor"),
    permitFeesIncluded: inferIncludedFlag(text, "permit"),
    bidReceivedDate: date,
    notes
  });
}

function extractBidAmount(text) {
  const priority = text.match(/(?:total|bid|proposal|estimate|contract)\s*(?:amount|price|total)?[^$\d]{0,24}\$?\s*([\d,]+(?:\.\d{2})?)/i);
  if (priority) return numberFromText(priority[1]);
  const amounts = [...text.matchAll(/\$\s*([\d,]+(?:\.\d{2})?)/g)].map((match) => numberFromText(match[1])).filter(Boolean);
  return amounts.length ? Math.max(...amounts) : "";
}

function extractAllowanceAmount(text) {
  const match = text.match(/allowance[^$\d]{0,40}\$?\s*([\d,]+(?:\.\d{2})?)/i);
  return match ? numberFromText(match[1]) : "";
}

function extractTimeline(text) {
  const match = text.match(/(?:timeline|schedule|duration|completion|complete|work period)[^\n\r]{0,40}?(\d+(?:\.\d+)?)\s*(business\s*)?(day|days|week|weeks|month|months)/i);
  if (match) return `${match[1]} ${match[3].toLowerCase()}`;
  const loose = text.match(/(\d+(?:\.\d+)?)\s*(business\s*)?(day|days|week|weeks|month|months)/i);
  return loose ? `${loose[1]} ${loose[3].toLowerCase()}` : "";
}

function extractDate(text) {
  const match = text.match(/\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4})\b/i);
  return match ? normalizeDateValue(match[1]) : "";
}

function extractSection(lines, labels) {
  const start = lines.findIndex((line) => labels.some((label) => line.toLowerCase().includes(label)));
  if (start < 0) return "";
  const collected = [];
  for (let index = start; index < Math.min(lines.length, start + 7); index += 1) {
    const line = lines[index].replace(/^(included|includes|scope of work|scope included|work included|excluded|exclusions|not included|does not include|notes|clarifications|assumptions|conditions)\s*:?\s*/i, "").trim();
    if (index > start && /^(included|includes|scope|excluded|exclusions|allowance|total|price|timeline|schedule|notes|clarifications)\b/i.test(line)) break;
    if (line) collected.push(line);
  }
  return collected.join("; ").slice(0, 420);
}

function inferIncludedFlag(text, keyword) {
  const nearby = new RegExp(`(?:${keyword}s?|${keyword} fees?)[^\\n\\r]{0,60}`, "ig");
  const snippets = [...text.matchAll(nearby)].map((match) => match[0].toLowerCase()).join(" ");
  if (!snippets) return "";
  if (/not included|excluded|by owner|owner provided|separate/i.test(snippets)) return "no";
  if (/included|includes|provided|part of/i.test(snippets)) return "yes";
  return "";
}

function numberFromText(value) {
  return Number(String(value || "").replace(/,/g, ""));
}

function removeBlankFields(values) {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== "" && value != null && !Number.isNaN(value)));
}

function yesNoOrTbd(value) {
  if (value === "yes") return "Yes";
  if (value === "no") return "No";
  return "TBD";
}

function safeExternalUrl(value) {
  const url = String(value || "").trim();
  return /^https?:\/\//i.test(url) ? url : "#";
}

function isOpenStatus(status) {
  return !status || !/complete|closed|done|resolved|pass|ok/i.test(String(status));
}

function isDueText(value) {
  return /due|overdue|service|repair|attention/i.test(String(value || ""));
}

function setText(selector, value) {
  const element = document.querySelector(selector);
  if (element) element.textContent = value;
}

function printTable(title, headers, rows) {
  return `
    <h2>${escapeHtml(title)}</h2>
    <table>
      <thead><tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr></thead>
      <tbody>
        ${
          rows.length
            ? rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")
            : `<tr><td colspan="${headers.length}">No entries yet</td></tr>`
        }
      </tbody>
    </table>
  `;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

render();
verifyStorage();

window.addEventListener("pagehide", () => {
  saveState();
  saveDrafts();
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    saveState();
    saveDrafts();
  }
});

setInterval(() => {
  renderStats();
  renderCalendar();
  renderPrintReport();
}, 60 * 60 * 1000);

if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
  navigator.serviceWorker.register("./sw.js").catch(() => {
    // The tracker still works without offline caching when opened as a local file.
  });
}
