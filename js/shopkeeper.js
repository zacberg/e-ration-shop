(() => {
  const data = window.shopkeeperData;
  const app = window.rationShopApp;
  const shopSelector = document.querySelector("#shopkeeperShop");
  const workspace = document.querySelector("#shopkeeperWorkspace");
  const message = document.querySelector("#shopkeeperMessage");
  const tabs = Array.from(document.querySelectorAll(".shopkeeper-tab"));
  const dayMs = 24 * 60 * 60 * 1000;
  let shopId = data.shops[0].id;
  let activeView = "dashboard";
  let complaintStatusFilter = "All statuses";
  let complaintTypeFilter = "All types";

  const make = (tag, className = "", text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
  const asDate = (value) => value
    ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? `${value}T00:00:00` : value)
    : null;
  const dateKey = (value) => {
    const date = value instanceof Date ? value : asDate(value);
    if (!date || Number.isNaN(date.getTime())) return "";
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  };
  const todayKey = () => dateKey(new Date());
  const currentShop = () => app.getShop(shopId);
  const itemName = (product, item) => item?.itemName || product.name;
  const itemCategory = (product, item) => item?.category || product.category;
  const inventory = () => data.state.catalog
    .map((product) => ({ product, item: data.getItem(shopId, product.id), stock: currentShop().stock[product.id] || 0 }))
    .filter((entry) => entry.item && entry.item.active !== false);
  const shopOrders = () => app.orders.filter((order) => order.shopId === shopId);
  const isPaid = (order) => order.paymentStatus === "Paid" || order.paymentStatus === "Collected"
    || (!order.paymentStatus && order.paymentMethod === "PayTM");
  const isRevenueOrder = (order) => order.status === "Delivered" && isPaid(order);
  const orderRevenue = (order) => order.totalPriceRupees || 0;
  const orderCogs = (order) => order.items.reduce((sum, item) => {
    return sum + (item.costPriceRupees || 0) * item.quantity;
  }, 0);
  const formatDate = (value) => {
    const date = asDate(value);
    return date ? date.toLocaleDateString() : "—";
  };
  const formatDateTime = (value) => {
    const date = asDate(value);
    return date ? date.toLocaleString() : "—";
  };
  const dateIsToday = (value) => dateKey(value) === todayKey();
  const dateIsThisMonth = (value) => {
    const date = asDate(value);
    const now = new Date();
    return date && date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  };
  const addHeading = (parent, level, title) => parent.append(make(`h${level}`, "", title));
  const appendCell = (row, value, className = "") => {
    const labels = JSON.parse(row.dataset.labels || "[]");
    const cell = make("td", className, value);
    cell.dataset.label = labels[row.cells.length] || "";
    row.append(cell);
    return cell;
  };
  const persistChanges = () => {
    if (!data.save() || !app.save()) {
      message.textContent = "Changes could not be fully saved. Check browser storage before continuing.";
      return false;
    }
    return true;
  };
  const makeButton = (text, className, action, type = "button") => {
    const button = make("button", className, text);
    button.type = type;
    if (action) button.addEventListener("click", action);
    return button;
  };
  const formField = (labelText, name, value = "", type = "text", options = {}) => {
    const label = make("label", "form-field");
    label.append(make("span", "", labelText));
    const input = make(type === "textarea" ? "textarea" : "input");
    input.name = name;
    if (type !== "textarea") input.type = type;
    if (options.required) input.required = true;
    if (options.min !== undefined) input.min = String(options.min);
    if (options.step !== undefined) input.step = String(options.step);
    if (options.max !== undefined) input.max = String(options.max);
    if (options.placeholder) input.placeholder = options.placeholder;
    if (options.rows) input.rows = options.rows;
    input.value = value;
    label.append(input);
    return label;
  };
  const addSelectField = (labelText, name, values, selected) => {
    const label = make("label", "form-field");
    label.append(make("span", "", labelText));
    const select = make("select");
    select.name = name;
    values.forEach((value) => {
      const option = make("option", "", value);
      option.value = value;
      option.selected = value === selected;
      select.append(option);
    });
    label.append(select);
    return label;
  };
  const table = (headers) => {
    const wrapper = make("div", "table-scroll");
    const node = make("table", "shopkeeper-table");
    const head = make("thead");
    const headRow = make("tr");
    headers.forEach((header) => headRow.append(make("th", "", header)));
    head.append(headRow);
    node.append(head, make("tbody"));
    wrapper.append(node);
    return {
      wrapper,
      body: node.querySelector("tbody"),
      makeRow() {
        const row = make("tr");
        row.dataset.labels = JSON.stringify(headers);
        return row;
      },
    };
  };
  const emptyRow = (body, count, text) => {
    const row = make("tr");
    const cell = make("td", "empty-cell", text);
    cell.colSpan = count;
    row.append(cell);
    body.append(row);
  };
  const movementTable = (entries) => {
    const view = table(["Date", "Item", "Change", "Reason", "User"]);
    entries.forEach((entry) => {
      const row = view.makeRow();
      appendCell(row, formatDateTime(entry.date));
      appendCell(row, entry.itemName);
      appendCell(row, `${entry.change > 0 ? "+" : ""}${entry.change}`, "numeric-cell");
      appendCell(row, entry.reason);
      appendCell(row, entry.user);
      view.body.append(row);
    });
    if (!entries.length) emptyRow(view.body, 5, "No stock movements recorded yet.");
    return view.wrapper;
  };
  const latestManagerNotifications = () => {
    const alerts = [];
    inventory().forEach(({ product, item, stock }) => {
      if (stock === 0) alerts.push({ date: new Date().toISOString(), type: "Out of stock", message: `${itemName(product, item)} is out of stock.` });
      else if (stock <= item.reorderLevel) alerts.push({ date: new Date().toISOString(), type: "Low stock", message: `${itemName(product, item)} has ${stock} packs remaining.` });
      if (item.expiryDate) {
        const remainingDays = (new Date(`${item.expiryDate}T00:00:00`).getTime() - Date.now()) / dayMs;
        if (remainingDays <= 30) {
          alerts.push({ date: new Date().toISOString(), type: "Expiry", message: `${itemName(product, item)} batch ${item.batch || "—"} expires ${formatDate(item.expiryDate)}.` });
        }
      }
    });
    shopOrders().forEach((order) => {
      const age = (Date.now() - new Date(order.date).getTime()) / (60 * 60 * 1000);
      if (!["Delivered", "Cancelled", "Rejected"].includes(order.status) && age >= 48) {
        alerts.push({ date: order.date, type: "Aging order", message: `Order ${order.id} has been pending for over 48 hours.` });
      }
    });
    return alerts;
  };
  const addPanel = (parent, title, content) => {
    const panel = make("section", "shopkeeper-panel");
    addHeading(panel, 3, title);
    if (content) panel.append(content);
    parent.append(panel);
    return panel;
  };
  const renderBarList = (items, valueKey, labelKey, formatter = money) => {
    const list = make("div", "bar-list");
    const maximum = Math.max(1, ...items.map((item) => item[valueKey]));
    items.forEach((item) => {
      const line = make("div", "bar-line");
      const label = make("div", "bar-label");
      label.append(make("span", "", item[labelKey]), make("strong", "", formatter(item[valueKey])));
      const track = make("div", "bar-track");
      const bar = make("span", "bar-fill");
      bar.style.width = `${Math.max(3, (item[valueKey] / maximum) * 100)}%`;
      bar.setAttribute("aria-label", `${item[labelKey]}: ${formatter(item[valueKey])}`);
      track.append(bar);
      line.append(label, track);
      list.append(line);
    });
    if (!items.length) list.append(make("p", "empty-note", "No data for this period yet."));
    return list;
  };
  const getSalesForDays = (days) => {
    const result = [];
    for (let offset = days - 1; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - offset);
      const key = dateKey(date);
      const amount = shopOrders()
        .filter((order) => isRevenueOrder(order) && dateKey(order.date) === key)
        .reduce((sum, order) => sum + orderRevenue(order), 0);
      result.push({ label: days === 7 ? date.toLocaleDateString(undefined, { weekday: "short" }) : key.slice(5), value: amount });
    }
    return result;
  };
  const renderDashboard = () => {
    const orders = shopOrders();
    const paidOrders = orders.filter(isRevenueOrder);
    const todaySales = paidOrders.filter((order) => dateIsToday(order.date)).reduce((sum, order) => sum + orderRevenue(order), 0);
    const monthSales = paidOrders.filter((order) => dateIsThisMonth(order.date)).reduce((sum, order) => sum + orderRevenue(order), 0);
    const monthProfit = paidOrders.filter((order) => dateIsThisMonth(order.date))
      .reduce((sum, order) => sum + orderRevenue(order) - orderCogs(order), 0);
    const pending = orders.filter((order) => !["Delivered", "Cancelled", "Rejected"].includes(order.status)).length;
    const low = inventory().filter(({ item, stock }) => stock > 0 && stock <= item.reorderLevel).length;
    const out = inventory().filter(({ stock }) => stock === 0).length;
    const codDue = orders.filter((order) => order.paymentMethod === "Cash on delivery"
      && !["Paid", "Collected"].includes(order.paymentStatus)
      && !["Cancelled", "Rejected"].includes(order.status))
      .reduce((sum, order) => sum + orderRevenue(order), 0);
    const metrics = make("div", "kpi-grid");
    [
      ["Today's sales", money(todaySales)],
      ["This month's revenue", money(monthSales)],
      ["Gross profit this month", money(monthProfit)],
      ["Pending orders", String(pending)],
      ["Low-stock items", String(low)],
      ["Out-of-stock items", String(out)],
      ["COD cash to collect", money(codDue)],
    ].forEach(([label, value]) => {
      const card = make("article", "kpi-card");
      card.append(make("span", "kpi-label", label), make("strong", "kpi-value", value));
      metrics.append(card);
    });
    workspace.append(metrics);
    const charts = make("div", "shopkeeper-grid two-col");
    const salesPanel = addPanel(charts, "Sales over time");
    const salesControls = make("div", "inline-controls");
    const period = addSelectField("Range", "salesDays", ["7 days", "30 days"], "7 days");
    period.querySelector("select").addEventListener("change", (event) => {
      salesPanel.querySelector(".bar-list").replaceWith(renderBarList(getSalesForDays(Number(event.target.value.split(" ")[0])).map((item) => ({
        dayLabel: item.label, saleValue: item.value,
      })), "saleValue", "dayLabel"));
    });
    salesControls.append(period);
    salesPanel.append(salesControls, renderBarList(getSalesForDays(7).map((item) => ({
      dayLabel: item.label, saleValue: item.value,
    })), "saleValue", "dayLabel"));
    const categoryPanel = addPanel(charts, "Revenue by category");
    const categoryTotals = {};
    paidOrders.forEach((order) => order.items.forEach((item) => {
      categoryTotals[item.category || "Other"] = (categoryTotals[item.category || "Other"] || 0) + item.lineTotalRupees;
    }));
    categoryPanel.append(renderBarList(Object.entries(categoryTotals).map(([label, value]) => ({ label, value })), "value", "label"));
    workspace.append(charts);
    const bottom = make("div", "shopkeeper-grid two-col");
    const topPanel = addPanel(bottom, "Top 5 selling items");
    const sold = {};
    paidOrders.forEach((order) => order.items.forEach((item) => {
      sold[item.name] = (sold[item.name] || 0) + item.quantity;
    }));
    topPanel.append(renderBarList(Object.entries(sold).map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value).slice(0, 5), "value", "label", (value) => `${value} packs`));
    const paymentPanel = addPanel(bottom, "Payment-method split");
    const payments = ["PayTM", "Cash on delivery"].map((method) => ({
      label: method,
      value: paidOrders.filter((order) => order.paymentMethod === method).reduce((sum, order) => sum + orderRevenue(order), 0),
    }));
    paymentPanel.append(renderBarList(payments, "value", "label"));
    workspace.append(bottom);
    const alerts = latestManagerNotifications();
    const alertsList = make("ul", "alert-list");
    alerts.slice(0, 12).forEach((alert) => alertsList.append(make("li", `alert-${alert.type.toLowerCase().replaceAll(" ", "-")}`, `${alert.type}: ${alert.message}`)));
    if (!alerts.length) alertsList.append(make("li", "empty-note", "No active alerts."));
    const notificationContent = make("div", "shopkeeper-grid two-col");
    addPanel(notificationContent, "Alerts", alertsList);
    const notifications = make("ul", "activity-list");
    [...app.notifications.filter((item) => item.shopId === shopId), ...data.state.notifications.filter((item) => item.shopId === shopId)]
      .slice(-8).reverse().forEach((item) => notifications.append(make("li", "", `${formatDateTime(item.date)} · ${item.message}`)));
    if (!notifications.children.length) notifications.append(make("li", "empty-note", "No recent notifications."));
    addPanel(notificationContent, "Notifications", notifications);
    workspace.append(notificationContent);
    const closing = make("div", "closing-summary");
    const todayOrders = paidOrders.filter((order) => dateIsToday(order.date));
    const todayMovements = data.state.movements.filter((entry) => entry.shopId === shopId && dateIsToday(entry.date));
    const codCollected = todayOrders.filter((order) => order.paymentMethod === "Cash on delivery" && order.paymentStatus === "Collected")
      .reduce((sum, order) => sum + orderRevenue(order), 0);
    const netStockChange = todayMovements.reduce((sum, entry) => sum + entry.change, 0);
    closing.append(make("p", "", `Today's paid sales: ${money(todaySales)} · COD collected: ${money(codCollected)} · Orders: ${todayOrders.length} · Stock movements: ${todayMovements.length} (${netStockChange > 0 ? "+" : ""}${netStockChange} packs)`));
    const printClosing = makeButton("Print daily closing", "secondary-button", () => {
      printDocument(`${currentShop().name} — daily closing`, `<h1>Daily closing</h1><p>${new Date().toLocaleDateString()}</p><p>Sales: ${money(todaySales)}</p><p>COD collected: ${money(codCollected)}</p><p>Paid orders: ${todayOrders.length}</p><p>Stock movements: ${todayMovements.length} (${netStockChange} packs net)</p>`);
    });
    closing.append(printClosing);
    addPanel(workspace, "Daily closing summary", closing);
  };

  let inventoryQuery = "";
  let inventoryCategory = "All";
  let inventoryStatus = "All stock";
  const renderInventoryTable = (holder) => {
    holder.replaceChildren();
    const view = table(["Item", "Category", "Unit", "Stock", "Reorder", "Cost price", "Subsidized / market price", "Stock value", "Expiry / batch", "Actions"]);
    const results = inventory().filter(({ product, item, stock }) => {
      const textMatch = `${itemName(product, item)} ${itemCategory(product, item)}`.toLowerCase().includes(inventoryQuery.toLowerCase());
      const categoryMatch = inventoryCategory === "All" || itemCategory(product, item) === inventoryCategory;
      const statusMatch = inventoryStatus === "All stock"
        || (inventoryStatus === "In stock" && stock > item.reorderLevel)
        || (inventoryStatus === "Low" && stock > 0 && stock <= item.reorderLevel)
        || (inventoryStatus === "Out" && stock === 0);
      return item.active !== false && textMatch && categoryMatch && statusMatch;
    });
    results.forEach(({ product, item, stock }) => {
      const row = view.makeRow();
      const nameCell = make("td");
      nameCell.append(make("strong", "", itemName(product, item)), make("span", "table-subtitle", product.id));
      nameCell.dataset.label = "Item";
      appendCell(row, "");
      row.children[0].replaceWith(nameCell);
      appendCell(row, itemCategory(product, item));
      appendCell(row, item.unit);
      const stockCell = make("td", "numeric-cell");
      const badge = stock === 0 ? "stock-badge out" : stock <= item.reorderLevel ? "stock-badge low" : "stock-badge in";
      stockCell.append(make("span", badge, `${stock} packs`));
      stockCell.dataset.label = "Stock";
      row.append(stockCell);
      appendCell(row, `${item.reorderLevel} packs`, "numeric-cell");
      appendCell(row, money(item.costPriceRupees), "numeric-cell");
      appendCell(row, `${money(item.sellingPriceRupees)} / ${money(item.marketPriceRupees)}`, "numeric-cell");
      appendCell(row, money(stock * item.costPriceRupees), "numeric-cell");
      appendCell(row, item.expiryDate ? `${formatDate(item.expiryDate)} · ${item.batch || "No batch"}` : item.batch || "—");
      const actions = make("td", "table-actions");
      actions.dataset.label = "Actions";
      actions.append(
        makeButton("Edit", "small-button", () => openItemForm(product.id)),
        makeButton("Adjust", "small-button", () => openAdjustment(product.id)),
        makeButton("Delete", "small-button danger-button", () => deleteItem(product.id)),
      );
      row.append(actions);
      view.body.append(row);
    });
    if (!results.length) emptyRow(view.body, 10, "No inventory items match these filters.");
    holder.append(view.wrapper);
  };
  const renderInventory = () => {
    const top = make("div", "section-toolbar");
    const intro = make("p", "muted", "Stock changes are shared with the customer shop immediately. Item prices and stock are managed for the selected shop.");
    const add = makeButton("Add item", "primary-button", () => openItemForm());
    top.append(intro, add);
    workspace.append(top);
    const filters = make("div", "inventory-filters");
    const searchLabel = make("label", "form-field");
    searchLabel.append(make("span", "", "Search items"));
    const search = make("input");
    search.type = "search";
    search.value = inventoryQuery;
    search.addEventListener("input", () => {
      inventoryQuery = search.value;
      renderInventoryTable(holder);
    });
    searchLabel.append(search);
    const categoryField = addSelectField("Category", "categoryFilter", ["All", ...new Set(inventory().map(({ product, item }) => itemCategory(product, item)))], inventoryCategory);
    const statusField = addSelectField("Stock status", "stockFilter", ["All stock", "In stock", "Low", "Out"], inventoryStatus);
    categoryField.querySelector("select").addEventListener("change", (event) => {
      inventoryCategory = event.target.value;
      renderInventoryTable(holder);
    });
    statusField.querySelector("select").addEventListener("change", (event) => {
      inventoryStatus = event.target.value;
      renderInventoryTable(holder);
    });
    filters.append(searchLabel, categoryField, statusField);
    workspace.append(filters);
    const holder = make("div");
    workspace.append(holder);
    renderInventoryTable(holder);
    addPanel(workspace, "Stock movement log", movementTable(data.state.movements.filter((entry) => entry.shopId === shopId).slice(0, 50)));
    const wastage = data.state.wastage.filter((entry) => entry.shopId === shopId);
    if (wastage.length) {
      const list = make("ul", "activity-list");
      wastage.slice(0, 10).forEach((entry) => list.append(make("li", "", `${formatDateTime(entry.date)} · ${entry.itemName}: ${entry.quantity} packs · ${entry.reason}`)));
      addPanel(workspace, "Wastage and spoilage", list);
    }
  };
  const openItemForm = (productId) => {
    const existing = productId ? data.state.catalog.find((product) => product.id === productId) : null;
    const item = existing ? data.getItem(shopId, productId) : null;
    const form = make("form", "shopkeeper-form item-form");
    form.append(make("h3", "", existing ? `Edit ${itemName(existing, item)}` : "Add inventory item"));
    const grid = make("div", "form-grid");
    if (existing) {
      const idDisplay = formField("Item ID", "idDisplay", existing.id);
      idDisplay.querySelector("input").disabled = true;
      grid.append(idDisplay);
    } else {
      grid.append(formField("Item ID (letters, numbers, hyphens)", "id", "", "text", { required: true, placeholder: "e.g. toor-dal" }));
    }
    grid.append(formField("Item name", "name", item?.itemName || existing?.name || "", "text", { required: true }));
    grid.append(addSelectField("Category", "category", ["Grains", "Pulses", "Pantry", "Other"], item?.category || existing?.category || "Grains"));
    grid.append(formField("Pack weight (kg)", "packSizeKg", item?.packSizeKg || existing?.packSizeKg || "1", "number", { required: true, min: 0.1, step: 0.1 }));
    grid.append(formField("Selling / subsidized price (₹)", "sellingPrice", item?.sellingPriceRupees || "", "number", { required: true, min: 0, step: 0.01 }));
    grid.append(formField("Market price (₹)", "marketPrice", item?.marketPriceRupees || "", "number", { required: true, min: 0, step: 0.01 }));
    grid.append(formField("Cost price (₹)", "costPrice", item?.costPriceRupees || "", "number", { required: true, min: 0, step: 0.01 }));
    grid.append(formField("Reorder level (packs)", "reorderLevel", item?.reorderLevel ?? data.getProfile(shopId).defaultReorderLevel, "number", { required: true, min: 0, step: 1 }));
    grid.append(formField("Unit", "unit", item?.unit || "pack", "text", { required: true }));
    grid.append(formField("Batch", "batch", item?.batch || ""));
    grid.append(formField("Expiry date", "expiryDate", item?.expiryDate || "", "date"));
    if (!existing) grid.append(formField("Opening stock (packs)", "openingStock", "0", "number", { required: true, min: 0, step: 1 }));
    form.append(grid);
    const actions = make("div", "form-actions");
    actions.append(makeButton(existing ? "Save changes" : "Add item", "primary-button", null, "submit"));
    actions.append(makeButton("Close", "secondary-button", () => render()));
    form.append(actions);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const fields = new FormData(form);
      const id = existing ? existing.id : String(fields.get("id")).trim().toLowerCase();
      if (!existing && (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || data.state.catalog.some((product) => product.id === id))) {
        message.textContent = "Use a unique item ID containing lowercase letters, numbers, and hyphens.";
        return;
      }
      const name = String(fields.get("name")).trim();
      const values = {
        name,
        category: fields.get("category"),
        packSizeKg: Number(fields.get("packSizeKg")),
        priceRupees: Number(fields.get("sellingPrice")),
        image: existing?.image || "assets/images/rice.svg",
        imageAlt: `${name} pack`,
        costPriceRupees: Number(fields.get("costPrice")),
        marketPriceRupees: Number(fields.get("marketPrice")),
        reorderLevel: Number(fields.get("reorderLevel")),
        unit: String(fields.get("unit")).trim(),
        batch: String(fields.get("batch")).trim(),
        expiryDate: fields.get("expiryDate"),
      };
      if (!name || !values.packSizeKg || values.packSizeKg <= 0 || !values.unit
        || ![values.priceRupees, values.costPriceRupees, values.marketPriceRupees, values.reorderLevel].every(Number.isFinite)
        || [values.priceRupees, values.costPriceRupees, values.marketPriceRupees, values.reorderLevel].some((value) => value < 0)
        || !Number.isInteger(values.reorderLevel)) {
        message.textContent = "Enter valid prices, pack weight, unit, and reorder level.";
        return;
      }
      if (existing) {
        Object.assign(item, {
          itemName: name,
          category: values.category,
          packSizeKg: values.packSizeKg,
          costPriceRupees: values.costPriceRupees,
          sellingPriceRupees: values.priceRupees,
          marketPriceRupees: values.marketPriceRupees,
          reorderLevel: values.reorderLevel,
          unit: values.unit,
          batch: values.batch,
          expiryDate: values.expiryDate,
          active: true,
        });
        data.recordActivity(shopId, "Edited inventory item", name);
      } else {
        const product = { id, name, ...values, openingStock: Number(fields.get("openingStock")) };
        if (!Number.isInteger(product.openingStock) || product.openingStock < 0) {
          message.textContent = "Opening stock must be a whole number at or above zero.";
          return;
        }
        data.addProduct(product, shopId);
        data.recordActivity(shopId, "Added inventory item", name);
        if (product.openingStock) data.recordMovement(shopId, id, product.openingStock, "Opening stock");
      }
      if (!persistChanges()) return;
      app.refresh();
      message.textContent = `${existing ? "Updated" : "Added"} item successfully.`;
      render();
    });
    const oldForm = workspace.querySelector(".item-form");
    if (oldForm) oldForm.remove();
    workspace.prepend(form);
    form.querySelector("input:not([disabled])")?.focus();
  };
  const openAdjustment = (productId) => {
    const product = data.state.catalog.find((entry) => entry.id === productId);
    const form = make("form", "shopkeeper-form adjustment-form");
    form.append(make("h3", "", `Adjust stock — ${itemName(product, data.getItem(shopId, productId))}`));
    const grid = make("div", "form-grid");
    grid.append(addSelectField("Adjustment type", "type", ["Add", "Remove", "Wastage", "Damage", "Correction"], "Add"));
    grid.append(formField("Quantity (packs)", "quantity", "1", "number", { required: true, min: 1, step: 1 }));
    grid.append(addSelectField("Correction direction", "direction", ["Increase", "Decrease"], "Increase"));
    grid.append(formField("Reason (required)", "reason", "", "text", { required: true }));
    form.append(grid);
    const actions = make("div", "form-actions");
    actions.append(makeButton("Save adjustment", "primary-button", null, "submit"), makeButton("Close", "secondary-button", () => render()));
    form.append(actions);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const fields = new FormData(form);
      const amount = Number(fields.get("quantity"));
      const type = String(fields.get("type"));
      const reason = String(fields.get("reason")).trim();
      const increase = type === "Add" || (type === "Correction" && fields.get("direction") === "Increase");
      const change = increase ? amount : -amount;
      const stock = currentShop().stock[productId] || 0;
      if (!Number.isInteger(amount) || amount <= 0 || !reason) {
        message.textContent = "Enter a whole-number quantity and a reason.";
        return;
      }
      if (stock + change < 0) {
        message.textContent = "This adjustment would make stock negative.";
        return;
      }
      currentShop().stock[productId] = stock + change;
      data.recordMovement(shopId, productId, change, `${type}: ${reason}`);
      if (type === "Wastage" || type === "Damage") {
        data.state.wastage.unshift({
          id: data.createId("WASTE"), shopId, productId, itemName: itemName(product, data.getItem(shopId, productId)),
          quantity: amount, reason: `${type}: ${reason}`, date: new Date().toISOString(),
        });
      }
      data.recordActivity(shopId, "Adjusted stock", `${itemName(product, data.getItem(shopId, productId))}: ${change > 0 ? "+" : ""}${change} (${reason})`);
      if (!persistChanges()) return;
      app.refresh();
      message.textContent = `Stock updated: ${currentShop().stock[productId]} packs.`;
      render();
    });
    const oldForm = workspace.querySelector(".adjustment-form");
    if (oldForm) oldForm.remove();
    workspace.prepend(form);
    form.querySelector("input[name='quantity']").focus();
  };
  const deleteItem = (productId) => {
    const product = data.state.catalog.find((entry) => entry.id === productId);
    if ((currentShop().stock[productId] || 0) > 0) {
      message.textContent = "Remove or write off all remaining stock before deleting this item.";
      return;
    }
    if (!window.confirm(`Remove ${itemName(product, data.getItem(shopId, productId))} from ${currentShop().name}'s customer shop? Historical orders will be retained.`)) return;
    data.getItem(shopId, productId).active = false;
    data.recordActivity(shopId, "Removed inventory item", itemName(product, data.getItem(shopId, productId)));
    if (!persistChanges()) return;
    app.refresh();
    message.textContent = `${itemName(product, data.getItem(shopId, productId))} was removed from this shop's active list.`;
    render();
  };

  const renderPurchases = () => {
    const totalSpend = data.state.purchases.filter((purchase) => purchase.shopId === shopId)
      .reduce((sum, purchase) => sum + purchase.totalRupees, 0);
    const summary = make("div", "section-summary");
    summary.append(make("strong", "", `Purchase spend recorded: ${money(totalSpend)}`));
    workspace.append(summary);
    addHeading(workspace, 3, "Record a purchase");
    const form = make("form", "shopkeeper-form purchase-form");
    const header = make("div", "form-grid");
    header.append(formField("Supplier / depot", "supplier", "Government Depot", "text", { required: true }));
    header.append(formField("Purchase date", "date", todayKey(), "date", { required: true }));
    header.append(formField("Invoice number", "invoice", "", "text", { required: true }));
    form.append(header);
    const linesHolder = make("div", "purchase-lines");
    const makeLine = () => {
      const row = make("div", "purchase-line");
      const productOptions = inventory().filter((entry) => entry.item.active !== false);
      const itemField = addSelectField("Item", "productId", productOptions.map((entry) => itemName(entry.product, entry.item)), productOptions[0] ? itemName(productOptions[0].product, productOptions[0].item) : "");
      itemField.querySelector("select").dataset.productSelect = "true";
      productOptions.forEach((entry, index) => {
        itemField.querySelector("select").options[index].value = entry.product.id;
      });
      row.append(itemField, formField("Quantity", "quantity", "10", "number", { required: true, min: 1, step: 1 }));
      const chosen = productOptions[0];
      row.append(formField("Cost per pack (₹)", "cost", chosen?.item.costPriceRupees || 0, "number", { required: true, min: 0, step: 0.01 }));
      itemField.querySelector("select").addEventListener("change", (event) => {
        const found = productOptions.find((entry) => entry.product.id === event.target.value);
        row.querySelector("input[name='cost']").value = found.item.costPriceRupees;
      });
      row.append(makeButton("Remove", "small-button danger-button", () => {
        if (linesHolder.children.length > 1) row.remove();
      }));
      return row;
    };
    linesHolder.append(makeLine());
    form.append(linesHolder);
    const addLine = makeButton("Add purchase line", "secondary-button", () => linesHolder.append(makeLine()));
    const actions = make("div", "form-actions");
    actions.append(addLine, makeButton("Save purchase", "primary-button", null, "submit"));
    form.append(actions);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const fields = new FormData(form);
      const items = Array.from(linesHolder.querySelectorAll(".purchase-line")).map((row) => {
        const productId = row.querySelector("[data-product-select]").value;
        const product = data.state.catalog.find((entry) => entry.id === productId);
        const quantity = Number(row.querySelector("input[name='quantity']").value);
        const costPriceRupees = Number(row.querySelector("input[name='cost']").value);
        return { productId, name: itemName(product, data.getItem(shopId, productId)), quantity, costPriceRupees, lineTotalRupees: quantity * costPriceRupees };
      });
      if (items.some((item) => !Number.isInteger(item.quantity) || item.quantity <= 0
        || !Number.isFinite(item.costPriceRupees) || item.costPriceRupees < 0)) {
        message.textContent = "Check that every purchase line has a valid quantity and cost.";
        return;
      }
      const purchase = {
        id: data.createId("PO"),
        shopId,
        supplier: String(fields.get("supplier")).trim(),
        date: fields.get("date"),
        invoiceNumber: String(fields.get("invoice")).trim(),
        items,
        totalRupees: items.reduce((sum, item) => sum + item.lineTotalRupees, 0),
      };
      items.forEach((entry) => {
        currentShop().stock[entry.productId] += entry.quantity;
        data.getItem(shopId, entry.productId).costPriceRupees = entry.costPriceRupees;
        data.recordMovement(shopId, entry.productId, entry.quantity, `Purchase ${purchase.invoiceNumber}`);
      });
      data.state.purchases.unshift(purchase);
      data.recordActivity(shopId, "Recorded purchase", `${purchase.invoiceNumber} · ${money(purchase.totalRupees)}`);
      if (!persistChanges()) return;
      app.refresh();
      message.textContent = `Purchase ${purchase.invoiceNumber} saved; stock and cost prices updated.`;
      render();
    });
    workspace.append(form);
    const historyPanel = addPanel(workspace, "Purchase history", null);
    const view = table(["Date", "Supplier", "Invoice", "Items", "Total"]);
    data.state.purchases.filter((purchase) => purchase.shopId === shopId)
      .slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).forEach((purchase) => {
        const row = view.makeRow();
        appendCell(row, formatDate(purchase.date));
        appendCell(row, purchase.supplier);
        appendCell(row, purchase.invoiceNumber);
        appendCell(row, purchase.items.map((item) => `${item.name} × ${item.quantity}`).join(", "));
        appendCell(row, money(purchase.totalRupees), "numeric-cell");
        view.body.append(row);
      });
    if (!view.body.children.length) emptyRow(view.body, 5, "No purchases recorded.");
    historyPanel.append(view.wrapper);
  };

  const renderOrderDetails = (order) => {
    const detail = make("details", "order-detail");
    const summary = make("summary", "", "View order details");
    detail.append(summary);
    const customer = order.customerName || "Ration customer";
    const lines = make("ul", "order-items");
    order.items.forEach((item) => lines.append(make("li", "", `${item.name}: ${item.quantity} × ${item.packSizeKg} kg · ${money(item.lineTotalRupees)}${item.costPriceRupees !== undefined ? ` · cost ${money(item.costPriceRupees * item.quantity)}` : ""}`)));
    detail.append(
      make("p", "", `Customer: ${customer} (${order.customerAadhaarLastFour ? `•••• ${order.customerAadhaarLastFour}` : "masked ID unavailable"})`),
      make("p", "", `Delivery address: ${order.deliveryAddress}`),
      make("p", "", `Weight: ${order.totalWeightKg} kg · Payment: ${order.paymentMethod} / ${order.paymentStatus || "Pending"}`),
      make("p", "", `Total: ${money(order.totalPriceRupees)}`),
      lines,
    );
    if (order.rejectionReason) detail.append(make("p", "form-error", `Reason: ${order.rejectionReason}`));
    const actions = make("div", "form-actions order-actions");
    const transition = {
      Placed: ["Accept", "Accepted"],
      Accepted: ["Mark packed", "Packed"],
      Packed: ["Out for delivery", "Out for Delivery"],
      "Out for Delivery": ["Mark delivered", "Delivered"],
    };
    const next = transition[order.status] || (order.status === "Processing" ? ["Accept", "Accepted"] : null);
    if (next) actions.append(makeButton(next[0], "small-button", () => changeOrderStatus(order, next[1])));
    if (order.paymentMethod === "Cash on delivery" && order.status === "Delivered" && !isPaid(order)) {
      actions.append(makeButton("Mark COD collected", "small-button", () => collectCod(order)));
    }
    if (!["Cancelled", "Rejected", "Delivered"].includes(order.status)) {
      actions.append(
        makeButton("Cancel order", "small-button danger-button", () => cancelOrder(order, "Cancelled")),
        makeButton("Reject order", "small-button danger-button", () => cancelOrder(order, "Rejected")),
      );
    }
    actions.append(makeButton("Print invoice / packing slip", "small-button", () => printInvoice(order)));
    detail.append(actions);
    if (Array.isArray(order.statusHistory) && order.statusHistory.length) {
      const history = make("ol", "status-history");
      order.statusHistory.forEach((entry) => history.append(make("li", "", `${entry.status} · ${formatDateTime(entry.date)}${entry.note ? ` · ${entry.note}` : ""}`)));
      detail.append(history);
    }
    return detail;
  };
  let orderStatusFilter = "All statuses";
  let orderPaymentFilter = "All payments";
  let orderFrom = "";
  let orderTo = "";
  const orderStatus = (order) => order.status === "Processing" ? "Placed" : order.status;
  const renderOrderList = (holder) => {
    holder.replaceChildren();
    const filtered = shopOrders().filter((order) => {
      const statusMatch = orderStatusFilter === "All statuses" || orderStatus(order) === orderStatusFilter;
      const paymentMatch = orderPaymentFilter === "All payments" || order.paymentMethod === orderPaymentFilter;
      const orderDateKey = dateKey(order.date);
      return statusMatch && paymentMatch && (!orderFrom || orderDateKey >= orderFrom) && (!orderTo || orderDateKey <= orderTo);
    }).sort((a, b) => new Date(b.date) - new Date(a.date));
    if (!filtered.length) {
      holder.append(make("p", "empty-note", "No orders match the selected filters."));
      return;
    }
    filtered.forEach((order) => {
      const card = make("article", "order-card shop-order-card");
      const header = make("div", "order-card-heading");
      header.append(make("h3", "", `Order ${order.id}`));
      const badgeClass = `status-pill ${orderStatus(order).toLowerCase().replaceAll(" ", "-")}`;
      header.append(make("span", badgeClass, orderStatus(order)));
      card.append(header);
      card.append(make("p", "", `${formatDateTime(order.date)} · ${order.customerName || "Ration customer"} · ${order.totalWeightKg} kg · ${money(order.totalPriceRupees)}`));
      card.append(make("p", "", `Payment: ${order.paymentMethod} — ${order.paymentStatus || (order.paymentMethod === "PayTM" ? "Paid" : "Pending")}`));
      card.append(renderOrderDetails(order));
      holder.append(card);
    });
  };
  const renderOrders = () => {
    const filters = make("div", "inventory-filters");
    const statusField = addSelectField("Status", "orderStatus", ["All statuses", "Placed", "Accepted", "Packed", "Out for Delivery", "Delivered", "Cancelled", "Rejected"], orderStatusFilter);
    statusField.querySelector("select").addEventListener("change", (event) => {
      orderStatusFilter = event.target.value;
      renderOrderList(holder);
    });
    const paymentField = addSelectField("Payment method", "orderPayment", ["All payments", "PayTM", "Cash on delivery"], orderPaymentFilter);
    paymentField.querySelector("select").addEventListener("change", (event) => {
      orderPaymentFilter = event.target.value;
      renderOrderList(holder);
    });
    const from = formField("From date", "orderFrom", orderFrom, "date");
    from.querySelector("input").addEventListener("change", (event) => {
      orderFrom = event.target.value;
      renderOrderList(holder);
    });
    const to = formField("To date", "orderTo", orderTo, "date");
    to.querySelector("input").addEventListener("change", (event) => {
      orderTo = event.target.value;
      renderOrderList(holder);
    });
    filters.append(statusField, paymentField, from, to);
    workspace.append(filters);
    const holder = make("div", "order-list shopkeeper-orders");
    workspace.append(holder);
    renderOrderList(holder);
  };
  const renderComplaints = () => {
    const shopComplaints = app.complaints.filter((entry) => entry.shopId === shopId);
    const openCount = shopComplaints.filter((entry) => entry.status !== "Resolved").length;
    document.querySelector("#shopkeeperComplaintCount").textContent = String(openCount);
    const filters = make("div", "complaint-filters");
    const statusFilter = addSelectField("Status", "complaintStatusFilter", ["All statuses", "Needs review", "In review", "Resolved"], complaintStatusFilter);
    statusFilter.querySelector("select").addEventListener("change", (event) => {
      complaintStatusFilter = event.target.value;
      render();
    });
    const typeFilter = addSelectField("Type", "complaintTypeFilter", ["All types", "Complaint", "Review"], complaintTypeFilter);
    typeFilter.querySelector("select").addEventListener("change", (event) => {
      complaintTypeFilter = event.target.value;
      render();
    });
    filters.append(statusFilter, typeFilter);
    workspace.append(filters);

    const entries = shopComplaints.filter((entry) => {
      return (complaintStatusFilter === "All statuses" || entry.status === complaintStatusFilter)
        && (complaintTypeFilter === "All types" || entry.type === complaintTypeFilter);
    }).slice().sort((left, right) => new Date(right.date) - new Date(left.date));
    if (!entries.length) {
      workspace.append(make("p", "empty-note", "No complaints or reviews match these filters."));
      return;
    }

    const list = make("div", "submission-list");
    entries.forEach((entry) => {
      const card = make("article", "submission-card shopkeeper-complaint");
      const heading = make("div", "submission-heading");
      heading.append(make("h3", "", entry.type));
      heading.append(make("span", `status-pill ${entry.status.toLowerCase().replace(/\s+/g, "-")}`, entry.status));
      card.append(heading);
      card.append(make("p", "muted", `${entry.orderLabel || entry.orderId || "General"} · ${formatDateTime(entry.date)}`));
      if (entry.rating) card.append(make("p", "", `Rating: ${entry.rating} / 5`));
      card.append(make("p", "submission-message", entry.message));
      if (entry.customerAadhaarLastFour) {
        card.append(make("p", "muted", `Customer: ${entry.customerName || "Ration customer"} · •••• ${entry.customerAadhaarLastFour}`));
      }

      const form = make("form", "shopkeeper-form complaint-response-form");
      const statusField = addSelectField("Status", "status", ["Needs review", "In review", "Resolved"], entry.status);
      const responseField = formField("Response to customer", "response", entry.response || "", "textarea", { rows: 3 });
      responseField.querySelector("textarea").maxLength = 500;
      const error = make("p", "form-error field-error");
      error.hidden = true;
      error.setAttribute("role", "alert");
      const feedback = make("p", "form-success");
      feedback.setAttribute("role", "status");
      const submit = makeButton("Save response", "primary-button", null, "submit");
      form.append(statusField, responseField, error, feedback, submit);
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        error.hidden = true;
        error.textContent = "";
        feedback.textContent = "";
        const nextStatus = statusField.querySelector("select").value;
        const response = form.elements.response.value.trim();
        if (nextStatus === "Resolved" && !response) {
          error.textContent = "A response is required when resolving an item.";
          error.hidden = false;
          form.elements.response.focus();
          return;
        }
        if (!app.updateComplaint(entry.id, { status: nextStatus, response })) {
          error.textContent = "The complaint update could not be saved in this browser.";
          error.hidden = false;
          return;
        }
        data.recordActivity(shopId, "Updated complaint", `${entry.id} · ${nextStatus}`);
        if (!data.save()) {
          error.textContent = "The response was saved, but the activity log could not be saved.";
          error.hidden = false;
          return;
        }
        message.textContent = "Complaint response saved.";
        render();
      });
      card.append(form);
      list.append(card);
    });
    workspace.append(list);
  };
  const changeOrderStatus = (order, status) => {
    const allowed = {
      Placed: "Accepted",
      Processing: "Accepted",
      Accepted: "Packed",
      Packed: "Out for Delivery",
      "Out for Delivery": "Delivered",
    };
    if (allowed[order.status] !== status) {
      message.textContent = "Order status must follow the displayed sequence.";
      return;
    }
    order.status = status;
    order.statusHistory = order.statusHistory || [];
    order.statusHistory.push({ status, date: new Date().toISOString(), note: "Updated by shopkeeper" });
    data.state.notifications.unshift({
      id: data.createId("NOTE"), shopId, date: new Date().toISOString(), type: "order",
      message: `Order ${order.id} moved to ${status}.`,
    });
    data.recordActivity(shopId, "Updated order status", `${order.id} → ${status}`);
    if (!persistChanges()) return;
    app.refresh();
    message.textContent = `Order ${order.id} marked ${status}.`;
    render();
  };
  const cancelOrder = (order, status) => {
    const reason = window.prompt(`${status === "Rejected" ? "Rejection" : "Cancellation"} reason (required):`);
    if (reason === null) return;
    if (!reason.trim()) {
      message.textContent = "A reason is required.";
      return;
    }
    if (["Cancelled", "Rejected", "Delivered"].includes(order.status)) return;
    if (!window.confirm(`${status} ${order.id} and return its items to stock?`)) return;
    order.items.forEach((item) => {
      currentShop().stock[item.productId] = (currentShop().stock[item.productId] || 0) + item.quantity;
      data.recordMovement(shopId, item.productId, item.quantity, `${status} ${order.id}: ${reason.trim()}`);
    });
    order.status = status;
    order.rejectionReason = reason.trim();
    order.statusHistory = order.statusHistory || [];
    order.statusHistory.push({ status, date: new Date().toISOString(), note: reason.trim() });
    data.recordActivity(shopId, status === "Rejected" ? "Rejected order" : "Cancelled order", `${order.id}: ${reason.trim()}`);
    if (!persistChanges()) return;
    app.refresh();
    message.textContent = `${order.id} ${status.toLowerCase()}; stock was restored.`;
    render();
  };
  const collectCod = (order) => {
    if (order.status !== "Delivered" || order.paymentMethod !== "Cash on delivery") return;
    order.paymentStatus = "Collected";
    order.statusHistory = order.statusHistory || [];
    order.statusHistory.push({ status: "COD collected", date: new Date().toISOString(), note: "Cash collected by shopkeeper" });
    data.recordActivity(shopId, "Collected COD", `${order.id} · ${money(order.totalPriceRupees)}`);
    if (!persistChanges()) return;
    app.refresh();
    message.textContent = `Cash for ${order.id} marked collected.`;
    render();
  };
  const printDocument = (title, body) => {
    const popup = window.open("", "_blank", "width=800,height=700");
    if (!popup) {
      message.textContent = "Print window was blocked. Allow pop-ups and try again.";
      return;
    }
    popup.document.write(`<!doctype html><html><head><title>${escapeHtml(title)}</title><style>body{font:16px Arial,sans-serif;max-width:760px;margin:32px auto;color:#123;padding:0 20px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #bbb;padding:8px;text-align:left}h1{border-bottom:3px solid #f93;padding-bottom:10px}@media print{button{display:none}}</style></head><body>${body}<button onclick="window.print()">Print</button></body></html>`);
    popup.document.close();
  };
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
  const printInvoice = (order) => {
    const rows = order.items.map((item) => `<tr><td>${escapeHtml(item.name)}</td><td>${item.quantity}</td><td>${item.packSizeKg} kg</td><td>${money(item.unitPriceRupees)}</td><td>${money(item.lineTotalRupees)}</td></tr>`).join("");
    printDocument(`Invoice ${order.id}`, `<h1>${escapeHtml(currentShop().name)}</h1><p>Order ${escapeHtml(order.id)} · ${formatDateTime(order.date)}</p><p>Customer: ${escapeHtml(order.customerName || "Ration customer")} · ID: •••• ${escapeHtml(order.customerAadhaarLastFour || "—")}</p><p>Ship to: ${escapeHtml(order.deliveryAddress || "")}</p><table><thead><tr><th>Item</th><th>Qty</th><th>Weight</th><th>Unit price</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table><p><strong>${order.totalWeightKg} kg · ${money(order.totalPriceRupees)} · ${escapeHtml(order.paymentMethod)}</strong></p><p>Packing slip / demo invoice — no tax claim.</p>`);
  };

  const getReportBounds = (period, start, end) => {
    const now = new Date();
    if (period === "Today") return [todayKey(), todayKey()];
    if (period === "7 days") {
      const date = new Date(now);
      date.setDate(date.getDate() - 6);
      return [dateKey(date), todayKey()];
    }
    if (period === "30 days") {
      const date = new Date(now);
      date.setDate(date.getDate() - 29);
      return [dateKey(date), todayKey()];
    }
    return [start || "0000-01-01", end || todayKey()];
  };
  let reportPeriod = "30 days";
  let reportStart = "";
  let reportEnd = "";
  let reportPayload = null;
  const renderReports = () => {
    const controls = make("div", "inventory-filters");
    const periodField = addSelectField("Report period", "reportPeriod", ["Today", "7 days", "30 days", "Custom range"], reportPeriod);
    periodField.querySelector("select").addEventListener("change", (event) => {
      reportPeriod = event.target.value;
      render();
    });
    const from = formField("From", "reportStart", reportStart, "date");
    from.querySelector("input").addEventListener("change", (event) => {
      reportStart = event.target.value;
      render();
    });
    const to = formField("To", "reportEnd", reportEnd, "date");
    to.querySelector("input").addEventListener("change", (event) => {
      reportEnd = event.target.value;
      render();
    });
    controls.append(periodField, from, to);
    workspace.append(controls);
    const bounds = getReportBounds(reportPeriod, reportStart, reportEnd);
    const periodOrders = shopOrders().filter((order) => {
      const date = dateKey(order.date);
      return date >= bounds[0] && date <= bounds[1] && isRevenueOrder(order);
    });
    const revenue = periodOrders.reduce((sum, order) => sum + orderRevenue(order), 0);
    const cogs = periodOrders.reduce((sum, order) => sum + orderCogs(order), 0);
    const profit = revenue - cogs;
    const purchasesSpend = data.state.purchases.filter((purchase) => purchase.shopId === shopId
      && purchase.date >= bounds[0] && purchase.date <= bounds[1])
      .reduce((sum, purchase) => sum + purchase.totalRupees, 0);
    const wastageSpend = data.state.wastage.filter((entry) => entry.shopId === shopId
      && dateKey(entry.date) >= bounds[0] && dateKey(entry.date) <= bounds[1])
      .reduce((sum, entry) => {
        const item = data.getItem(shopId, entry.productId);
        return sum + entry.quantity * (item?.costPriceRupees || 0);
      }, 0);
    const summary = make("div", "report-summary");
    [
      ["Revenue", money(revenue)],
      ["COGS", money(cogs)],
      ["Gross profit", money(profit)],
      ["Profit margin", `${revenue ? ((profit / revenue) * 100).toFixed(1) : "0.0"}%`],
      ["Purchase spend", money(purchasesSpend)],
      ["Wastage cost", money(wastageSpend)],
      ["Net position", money(revenue - purchasesSpend - wastageSpend)],
    ].forEach(([label, value]) => {
      const card = make("div", "report-stat");
      card.append(make("span", "", label), make("strong", "", value));
      summary.append(card);
    });
    workspace.append(summary);
    const grouped = { item: {}, category: {}, day: {}, month: {}, payment: {} };
    periodOrders.forEach((order) => {
      const day = dateKey(order.date);
      grouped.day[day] = (grouped.day[day] || 0) + orderRevenue(order);
      const month = day.slice(0, 7);
      grouped.month[month] = (grouped.month[month] || 0) + orderRevenue(order);
      grouped.payment[order.paymentMethod] = (grouped.payment[order.paymentMethod] || 0) + orderRevenue(order);
      order.items.forEach((line) => {
        const amount = line.lineTotalRupees || 0;
        const cost = line.quantity * (line.costPriceRupees || 0);
        const name = line.name;
        const category = line.category || "Other";
        grouped.item[name] = grouped.item[name] || { quantity: 0, revenue: 0, cogs: 0 };
        grouped.item[name].quantity += line.quantity;
        grouped.item[name].revenue += amount;
        grouped.item[name].cogs += cost;
        grouped.category[category] = (grouped.category[category] || 0) + amount;
      });
    });
    const breakdown = make("div", "shopkeeper-grid two-col");
    const itemPanel = addPanel(breakdown, "Item profitability");
    const itemView = table(["Item", "Sold", "Revenue", "COGS", "Profit"]);
    Object.entries(grouped.item).sort((a, b) => b[1].revenue - a[1].revenue).forEach(([name, item]) => {
      const row = itemView.makeRow();
      appendCell(row, name);
      appendCell(row, `${item.quantity} packs`, "numeric-cell");
      appendCell(row, money(item.revenue), "numeric-cell");
      appendCell(row, money(item.cogs), "numeric-cell");
      appendCell(row, money(item.revenue - item.cogs), "numeric-cell");
      itemView.body.append(row);
    });
    if (!itemView.body.children.length) emptyRow(itemView.body, 5, "No paid deliveries in this period.");
    itemPanel.append(itemView.wrapper);
    const categoryPanel = addPanel(breakdown, "Revenue by category");
    categoryPanel.append(renderBarList(Object.entries(grouped.category).map(([label, value]) => ({ label, value })), "value", "label"));
    const dailyPanel = addPanel(breakdown, "Revenue by day");
    dailyPanel.append(renderBarList(Object.entries(grouped.day).sort((a, b) => a[0].localeCompare(b[0]))
      .map(([label, value]) => ({ label: formatDate(label), value })), "value", "label"));
    const monthlyPanel = addPanel(breakdown, "Revenue by month");
    monthlyPanel.append(renderBarList(Object.entries(grouped.month).map(([label, value]) => ({ label, value })), "value", "label"));
    const paymentPanel = addPanel(breakdown, "Revenue by payment method");
    paymentPanel.append(renderBarList(Object.entries(grouped.payment).map(([label, value]) => ({ label, value })), "value", "label"));
    workspace.append(breakdown);
    const soldQuantities = {};
    periodOrders.forEach((order) => order.items.forEach((line) => {
      soldQuantities[line.productId] = (soldQuantities[line.productId] || 0) + line.quantity;
    }));
    const rankedProducts = inventory().map(({ product, item }) => ({
      label: itemName(product, item),
      value: soldQuantities[product.id] || 0,
    })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
    const sellerPanels = make("div", "shopkeeper-grid two-col");
    addPanel(sellerPanels, "Best sellers by quantity", renderBarList(rankedProducts.slice(0, 5), "value", "label", (value) => `${value} packs`));
    addPanel(sellerPanels, "Lowest sellers by quantity", renderBarList(rankedProducts.slice(-5).reverse(), "value", "label", (value) => `${value} packs`));
    workspace.append(sellerPanels);
    const stockView = table(["Slow-moving stock", "Current stock", "Last sale"]);
    inventory().forEach(({ product, stock }) => {
      const lastSale = shopOrders().flatMap((order) => order.items.map((item) => ({ order, item })))
        .filter(({ item }) => item.productId === product.id)
        .sort((a, b) => new Date(b.order.date) - new Date(a.order.date))[0]?.order;
      if (!lastSale || (Date.now() - new Date(lastSale.date).getTime()) > 14 * dayMs) {
        const row = stockView.makeRow();
        appendCell(row, product.name);
        appendCell(row, `${stock} packs`, "numeric-cell");
        appendCell(row, lastSale ? formatDate(lastSale.date) : "Never");
        stockView.body.append(row);
      }
    });
    if (!stockView.body.children.length) emptyRow(stockView.body, 3, "No slow-moving stock identified.");
    const slowPanel = addPanel(workspace, "Slow-moving stock (no sale in 14 days)", stockView.wrapper);
    const exportButton = makeButton("Export CSV", "secondary-button", () => exportReport(reportPayload));
    const printButton = makeButton("Print report", "secondary-button", () => printReport(reportPayload));
    const reportActions = make("div", "form-actions");
    reportActions.append(exportButton, printButton);
    workspace.append(reportActions);
    reportPayload = {
      bounds, revenue, cogs, profit, margin: revenue ? (profit / revenue) * 100 : 0,
      purchasesSpend, wastageSpend, net: revenue - purchasesSpend - wastageSpend,
      items: Object.entries(grouped.item).map(([name, values]) => ({ name, ...values })),
    };
  };
  const csvEscape = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const exportReport = (report) => {
    const rows = [
      ["Metric", "Value"],
      ["Period", `${report.bounds[0]} to ${report.bounds[1]}`],
      ["Revenue", report.revenue],
      ["COGS", report.cogs],
      ["Gross profit", report.profit],
      ["Profit margin %", report.margin.toFixed(2)],
      ["Purchase spend", report.purchasesSpend],
      ["Wastage cost", report.wastageSpend],
      ["Net position", report.net],
      [],
      ["Item", "Quantity sold", "Revenue", "COGS", "Profit"],
      ...report.items.map((item) => [item.name, item.quantity, item.revenue, item.cogs, item.revenue - item.cogs]),
    ];
    const content = rows.map((row) => row.map(csvEscape).join(",")).join("\r\n");
    const blob = new Blob([`\uFEFF${content}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = make("a");
    link.href = url;
    link.download = `shop-report-${shopId}-${report.bounds[0]}-to-${report.bounds[1]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };
  const printReport = (report) => {
    const rows = report.items.map((item) => `<tr><td>${escapeHtml(item.name)}</td><td>${item.quantity}</td><td>${money(item.revenue)}</td><td>${money(item.cogs)}</td><td>${money(item.revenue - item.cogs)}</td></tr>`).join("");
    printDocument(`${currentShop().name} sales report`, `<h1>${escapeHtml(currentShop().name)} — sales report</h1><p>${report.bounds[0]} to ${report.bounds[1]}</p><p>Revenue ${money(report.revenue)} · COGS ${money(report.cogs)} · Profit ${money(report.profit)} · Margin ${report.margin.toFixed(1)}%</p><p>Purchase spend ${money(report.purchasesSpend)} · Wastage ${money(report.wastageSpend)} · Net ${money(report.net)}</p><table><thead><tr><th>Item</th><th>Sold</th><th>Revenue</th><th>COGS</th><th>Profit</th></tr></thead><tbody>${rows}</tbody></table>`);
  };

  const renderCustomers = () => {
    const customers = new Map();
    shopOrders().forEach((order) => {
      const key = order.customerId || order.customerAadhaarLastFour || order.customerName || order.id;
      const entry = customers.get(key) || {
        name: order.customerName || "Ration customer",
        lastFour: order.customerAadhaarLastFour || "",
        count: 0,
        spend: 0,
        lastOrder: order.date,
        monthKg: 0,
      };
      entry.count += 1;
      if (isRevenueOrder(order)) entry.spend += orderRevenue(order);
      if (new Date(order.date) > new Date(entry.lastOrder)) entry.lastOrder = order.date;
      if (dateIsThisMonth(order.date) && !["Cancelled", "Rejected"].includes(order.status)) {
        entry.monthKg += order.totalWeightKg;
      }
      customers.set(key, entry);
    });
    const view = table(["Customer", "Ration card / masked Aadhaar", "Orders", "Total spent", "Last order", "Monthly quota"]);
    Array.from(customers.values()).sort((a, b) => b.spend - a.spend).forEach((customer) => {
      const row = view.makeRow();
      appendCell(row, customer.name);
      appendCell(row, customer.lastFour ? `•••• •••• ${customer.lastFour}` : "Masked ID unavailable");
      appendCell(row, String(customer.count), "numeric-cell");
      appendCell(row, money(customer.spend), "numeric-cell");
      appendCell(row, formatDate(customer.lastOrder));
      const quota = make("td");
      quota.dataset.label = "Monthly quota";
      const progress = make("progress");
      progress.max = 35;
      progress.value = Math.min(35, customer.monthKg);
      progress.setAttribute("aria-label", `${customer.monthKg} kg of 35 kg monthly quota`);
      quota.append(progress, make("span", "table-subtitle", `${customer.monthKg} / 35 kg`));
      row.append(quota);
      view.body.append(row);
    });
    if (!customers.size) emptyRow(view.body, 6, "Customers appear here after they place orders at this shop.");
    workspace.append(view.wrapper);
    const notice = make("p", "muted", "Aadhaar is never stored or shown here in full. Demo identities show only the last four digits.");
    workspace.append(notice);
  };

  const renderSettings = () => {
    const profile = data.getProfile(shopId);
    const form = make("form", "shopkeeper-form settings-form");
    const grid = make("div", "form-grid");
    grid.append(formField("Shop name", "name", profile.name, "text", { required: true }));
    grid.append(formField("Address", "address", profile.address, "text", { required: true }));
    grid.append(formField("Contact", "contact", profile.contact, "tel", { required: true }));
    grid.append(formField("Opening hours", "hours", profile.hours, "text", { required: true }));
    grid.append(formField("Delivery slots", "deliverySlots", profile.deliverySlots, "text"));
    grid.append(formField("Default low-stock threshold (packs)", "defaultReorderLevel", profile.defaultReorderLevel, "number", { required: true, min: 0, step: 1 }));
    const toggleLabel = make("label", "toggle-field");
    const toggle = make("input");
    toggle.type = "checkbox";
    toggle.name = "deliveryEnabled";
    toggle.checked = profile.deliveryEnabled;
    toggleLabel.append(toggle, make("span", "", "Delivery enabled"));
    grid.append(toggleLabel);
    form.append(grid);
    const actions = make("div", "form-actions");
    actions.append(makeButton("Save shop settings", "primary-button", null, "submit"));
    form.append(actions);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const fields = new FormData(form);
      const updated = {
        name: String(fields.get("name")).trim(),
        address: String(fields.get("address")).trim(),
        contact: String(fields.get("contact")).trim(),
        hours: String(fields.get("hours")).trim(),
        deliverySlots: String(fields.get("deliverySlots")).trim(),
        defaultReorderLevel: Number(fields.get("defaultReorderLevel")),
        deliveryEnabled: toggle.checked,
      };
      if (!updated.name || !updated.address || !updated.contact || !updated.hours
        || !Number.isInteger(updated.defaultReorderLevel) || updated.defaultReorderLevel < 0) {
        message.textContent = "Complete required shop details and enter a whole-number reorder threshold.";
        return;
      }
      data.setProfile(shopId, updated);
      data.recordActivity(shopId, "Updated shop settings", "Shop profile and delivery preferences");
      if (!persistChanges()) return;
      app.refresh();
      message.textContent = "Shop settings saved.";
      render();
    });
    workspace.append(form);
    const activityList = make("ul", "activity-list");
    data.state.activity.filter((entry) => entry.shopId === shopId).slice(0, 40).forEach((entry) => {
      activityList.append(make("li", "", `${formatDateTime(entry.date)} · ${entry.user} · ${entry.action}: ${entry.details}`));
    });
    if (!activityList.children.length) activityList.append(make("li", "empty-note", "Shopkeeper actions will be recorded here."));
    addPanel(workspace, "Activity / audit log", activityList);
    const notificationList = make("ul", "activity-list");
    [...app.notifications.filter((entry) => entry.shopId === shopId), ...data.state.notifications.filter((entry) => entry.shopId === shopId)]
      .slice(-50).reverse().forEach((entry) => notificationList.append(make("li", "", `${formatDateTime(entry.date)} · ${entry.message}`)));
    if (!notificationList.children.length) notificationList.append(make("li", "empty-note", "No notifications."));
    addPanel(workspace, "Notification center", notificationList);
  };

  const render = () => {
    workspace.replaceChildren();
    workspace.setAttribute("aria-labelledby", `shopTab-${activeView}`);
    const complaintCount = app.complaints.filter((entry) => entry.shopId === shopId && entry.status !== "Resolved").length;
    document.querySelector("#shopkeeperComplaintCount").textContent = String(complaintCount);
    Array.from(shopSelector.options).forEach((option, index) => {
      option.textContent = `${data.shops[index].name} (${data.shops[index].id})`;
    });
    tabs.forEach((tab) => {
      const selected = tab.dataset.view === activeView;
      tab.classList.toggle("active", selected);
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    if (activeView === "dashboard") renderDashboard();
    if (activeView === "inventory") renderInventory();
    if (activeView === "purchases") renderPurchases();
    if (activeView === "orders") renderOrders();
    if (activeView === "complaints") renderComplaints();
    if (activeView === "reports") renderReports();
    if (activeView === "customers") renderCustomers();
    if (activeView === "settings") renderSettings();
  };

  data.shops.forEach((shop) => {
    const option = make("option", "", `${shop.name} (${shop.id})`);
    option.value = shop.id;
    shopSelector.append(option);
  });
  shopSelector.addEventListener("change", () => {
    shopId = shopSelector.value;
    render();
  });
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => {
      activeView = tab.dataset.view;
      render();
    });
    tab.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      const offset = event.key === "ArrowRight" ? 1 : -1;
      const next = tabs[(index + offset + tabs.length) % tabs.length];
      next.focus();
      next.click();
    });
  });
  document.querySelector("#demoRole").addEventListener("change", render);
  render();
})();
