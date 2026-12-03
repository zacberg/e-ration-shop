(() => {
  const app = window.rationShopApp;
  const shopData = window.shopkeeperData;
  const customerWorkspace = document.querySelector("#customerComplaints");
  const retailerWorkspace = document.querySelector("#retailerWorkspace");
  const adminWorkspace = document.querySelector("#adminWorkspace");
  const make = (tag, className = "", text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;
  const formatDate = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
  };
  const statusClass = (status) => status.toLowerCase().replace(/\s+/g, "-");
  const statusPill = (status) => make("span", `status-pill ${statusClass(status)}`, status);

  const panel = (title, className = "role-panel") => {
    const section = make("section", className);
    section.append(make("h3", "", title));
    return section;
  };
  const field = (form, labelText, name, control, required = false) => {
    const wrapper = make("label", "form-field");
    const label = make("span", "", labelText);
    if (required) label.append(make("span", "required-mark", " *"));
    control.id = name;
    control.name = name;
    if (required) control.required = true;
    wrapper.append(label, control);
    const error = make("p", "form-error field-error");
    error.id = `${name}Error`;
    error.setAttribute("role", "alert");
    error.hidden = true;
    wrapper.append(error);
    control.setAttribute("aria-describedby", error.id);
    form.append(wrapper);
    return { control, error };
  };
  const setError = (entry, message) => {
    entry.error.textContent = message;
    entry.error.hidden = !message;
    entry.control.setAttribute("aria-invalid", String(Boolean(message)));
  };
  const table = (headers) => {
    const wrapper = make("div", "table-scroll");
    const node = make("table", "shopkeeper-table role-table");
    const head = make("thead");
    const headRow = make("tr");
    headers.forEach((header) => headRow.append(make("th", "", header)));
    head.append(headRow);
    const body = make("tbody");
    node.append(head, body);
    wrapper.append(node);
    return {
      wrapper,
      body,
      makeRow() {
        const row = make("tr");
        row.dataset.labels = JSON.stringify(headers);
        return row;
      },
    };
  };
  const addCell = (row, value, className = "") => {
    const cell = make("td", className, value);
    const labels = JSON.parse(row.dataset.labels || "[]");
    cell.dataset.label = labels[row.cells.length] || "";
    row.append(cell);
    return cell;
  };
  const emptyRow = (view, count, text) => {
    const row = view.makeRow();
    const cell = addCell(row, text, "empty-cell");
    cell.colSpan = count;
    view.body.append(row);
  };

  const renderCustomerComplaints = () => {
    customerWorkspace.replaceChildren();
    const entryPanel = panel("Submit a complaint or review");
    const form = make("form", "role-form");
    form.noValidate = true;
    const typeSelect = make("select");
    typeSelect.append(new Option("Choose a submission type", ""));
    typeSelect.append(new Option("Complaint", "Complaint"));
    typeSelect.append(new Option("Review", "Review"));
    const typeField = field(form, "Type", "complaintType", typeSelect, true);

    const orderSelect = make("select");
    orderSelect.append(new Option("Choose an order or General", ""));
    orderSelect.append(new Option("General, not about an order", "general"));
    const customerOrders = app.orders.filter((order) => {
      return order.customerAadhaarLastFour === app.customerLastFour;
    });
    customerOrders.slice().reverse().forEach((order) => {
      orderSelect.append(new Option(`${order.id} · ${order.shopName}`, order.id));
    });
    const orderField = field(form, "Order", "complaintOrder", orderSelect, true);

    const messageInput = make("textarea");
    messageInput.rows = 4;
    messageInput.maxLength = 500;
    const messageField = field(form, "Message (500 characters maximum)", "complaintMessage", messageInput, true);
    const characterCount = make("p", "character-count", "0 / 500 characters");
    characterCount.setAttribute("aria-live", "polite");
    messageField.control.parentElement.append(characterCount);

    const ratingSelect = make("select");
    ratingSelect.append(new Option("Choose a rating", ""));
    [1, 2, 3, 4, 5].forEach((rating) => ratingSelect.append(new Option(`${rating} star${rating === 1 ? "" : "s"}`, String(rating))));
    const ratingField = field(form, "Rating (required for reviews)", "complaintRating", ratingSelect);
    ratingField.control.closest(".form-field").hidden = true;

    const formMessage = make("p", "form-success");
    formMessage.setAttribute("role", "status");
    form.append(formMessage, make("button", "primary-button", "Submit"));
    form.querySelector("button").type = "submit";
    entryPanel.append(form);

    typeSelect.addEventListener("change", () => {
      const needsRating = typeSelect.value === "Review";
      ratingField.control.closest(".form-field").hidden = !needsRating;
      ratingField.control.required = needsRating;
      if (!needsRating) {
        ratingField.control.value = "";
        setError(ratingField, "");
      }
    });
    messageInput.addEventListener("input", () => {
      characterCount.textContent = `${messageInput.value.length} / 500 characters`;
      if (messageInput.value.trim()) setError(messageField, "");
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      formMessage.textContent = "";
      [typeField, orderField, messageField, ratingField].forEach((entry) => setError(entry, ""));
      let valid = true;
      if (!typeSelect.value) {
        setError(typeField, "Choose Complaint or Review.");
        valid = false;
      }
      if (!orderSelect.value) {
        setError(orderField, "Choose one of your orders or General.");
        valid = false;
      }
      const message = messageInput.value.trim();
      if (!message) {
        setError(messageField, "Enter a message.");
        valid = false;
      } else if (message.length > 500) {
        setError(messageField, "Message must be 500 characters or fewer.");
        valid = false;
      }
      const rating = Number(ratingSelect.value);
      if (typeSelect.value === "Review" && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
        setError(ratingField, "Choose a rating from 1 to 5.");
        valid = false;
      }
      const order = app.orders.find((entry) => entry.id === orderSelect.value);
      const shopId = order ? order.shopId : (orderSelect.value === "general" && app.selectedShop ? app.selectedShop.id : "");
      if (orderSelect.value === "general" && !shopId) {
        setError(orderField, "Choose a shop on the Shop screen before submitting a general message.");
        valid = false;
      }
      if (!valid) {
        const firstInvalid = form.querySelector('[aria-invalid="true"]');
        if (firstInvalid) firstInvalid.focus();
        return;
      }
      const complaint = {
        id: `CMP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        type: typeSelect.value,
        orderId: order ? order.id : null,
        orderLabel: order ? order.id : "General",
        shopId,
        customerAadhaarLastFour: app.customerLastFour,
        customerName: order ? order.customerName : `Customer •••• ${app.customerLastFour}`,
        message,
        rating: typeSelect.value === "Review" ? rating : null,
        date: new Date().toISOString(),
        status: "Needs review",
        response: "",
      };
      if (!app.addComplaint(complaint)) {
        formMessage.className = "form-error";
        formMessage.textContent = "The submission could not be saved in this browser.";
        return;
      }
      form.reset();
      characterCount.textContent = "0 / 500 characters";
      ratingField.control.closest(".form-field").hidden = true;
      renderCustomerComplaints();
      const successMessage = customerWorkspace.querySelector(".role-form > .form-success");
      successMessage.textContent = "Your submission has been saved.";
    });

    const listPanel = panel("Your submissions");
    const submissions = app.complaints
      .filter((entry) => entry.customerAadhaarLastFour === app.customerLastFour)
      .slice()
      .sort((left, right) => new Date(right.date) - new Date(left.date));
    if (!submissions.length) {
      listPanel.append(make("p", "empty-note", "You have not submitted a complaint or review yet."));
    } else {
      const list = make("div", "submission-list");
      submissions.forEach((entry) => {
        const card = make("article", "submission-card");
        const heading = make("div", "submission-heading");
        heading.append(make("h4", "", entry.type), statusPill(entry.status));
        card.append(heading);
        card.append(make("p", "muted", `${entry.orderLabel || (entry.orderId || "General")} · ${formatDate(entry.date)}`));
        if (entry.rating) card.append(make("p", "", `Rating: ${entry.rating} / 5`));
        card.append(make("p", "submission-message", entry.message));
        if (entry.response) {
          const response = make("p", "shop-response", `Shopkeeper response: ${entry.response}`);
          card.append(response);
        }
        list.append(card);
      });
      listPanel.append(list);
    }
    customerWorkspace.append(entryPanel, listPanel);
  };

  const renderRetailer = () => {
    retailerWorkspace.replaceChildren();
    const supplyPanel = panel("Supply stock");
    const form = make("form", "role-form");
    form.noValidate = true;
    const shopSelect = make("select");
    app.shops.forEach((shop) => shopSelect.append(new Option(`${shop.name} (${shop.id})`, shop.id)));
    field(form, "Shop", "supplyShop", shopSelect, true);
    const productSelect = make("select");
    const populateProducts = () => {
      productSelect.replaceChildren();
      const activeProducts = app.products.filter((product) => {
        const item = shopData.getItem(shopSelect.value, product.id);
        return item && item.active !== false;
      });
      activeProducts.forEach((product) => {
        const item = shopData.getItem(shopSelect.value, product.id);
        productSelect.append(new Option(item.itemName || product.name, product.id));
      });
      if (!activeProducts.length) productSelect.append(new Option("No products available", ""));
    };
    const productField = field(form, "Product", "supplyProduct", productSelect, true);
    const quantityInput = make("input");
    quantityInput.type = "number";
    quantityInput.min = "1";
    quantityInput.step = "1";
    const quantityField = field(form, "Quantity (whole number above 0)", "supplyQuantity", quantityInput, true);
    shopSelect.addEventListener("change", populateProducts);
    populateProducts();
    const formMessage = make("p", "form-success");
    formMessage.setAttribute("role", "status");
    const submit = make("button", "primary-button", "Supply stock");
    submit.type = "submit";
    form.append(formMessage, submit);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      setError(productField, "");
      setError(quantityField, "");
      formMessage.textContent = "";
      const shop = app.getShop(shopSelect.value);
      const product = app.products.find((entry) => entry.id === productSelect.value);
      const quantity = Number(quantityInput.value);
      let valid = true;
      if (!shop || !product || !shopData.getItem(shopSelect.value, productSelect.value)
        || shopData.getItem(shopSelect.value, productSelect.value).active === false) {
        setError(productField, "Choose a product available at the selected shop.");
        valid = false;
      }
      if (!Number.isInteger(quantity) || quantity <= 0) {
        setError(quantityField, "Enter a whole number above 0.");
        valid = false;
      }
      if (!valid) return;
      const item = shopData.getItem(shop.id, product.id);
      const invoiceNumber = shopData.createId("RET");
      shop.stock[product.id] = (shop.stock[product.id] || 0) + quantity;
      const lineTotalRupees = quantity * item.costPriceRupees;
      shopData.state.purchases.unshift({
        id: invoiceNumber,
        shopId: shop.id,
        supplier: "Retailer",
        date: new Date().toISOString().slice(0, 10),
        invoiceNumber,
        items: [{
          productId: product.id,
          name: item.itemName || product.name,
          quantity,
          costPriceRupees: item.costPriceRupees,
          lineTotalRupees,
        }],
        totalRupees: lineTotalRupees,
      });
      shopData.recordMovement(shop.id, product.id, quantity, `Retailer supply · ${invoiceNumber}`, "Retailer");
      shopData.recordActivity(shop.id, "Received retailer supply", `${quantity} packs of ${item.itemName || product.name}; supplier Retailer`);
      const demoSaved = app.save();
      const shopkeeperSaved = shopData.save();
      if (!demoSaved || !shopkeeperSaved) {
        formMessage.className = "form-error";
        formMessage.textContent = "Stock was updated, but all changes could not be saved. Check browser storage.";
        app.refresh();
        return;
      }
      app.refresh();
      renderRetailer();
      const successMessage = retailerWorkspace.querySelector(".role-form > .form-success");
      successMessage.textContent = `${quantity} packs supplied to ${shop.name}.`;
    });
    supplyPanel.append(form);

    const stockPanel = panel("Stock by shop and product");
    const view = table(["Shop", "Product", "Current stock"]);
    app.shops.forEach((shop) => {
      app.products.forEach((product) => {
        const item = shopData.getItem(shop.id, product.id);
        const row = view.makeRow();
        addCell(row, shop.name);
        addCell(row, item?.itemName || product.name);
        addCell(row, shop.stock[product.id] > 0 ? `${shop.stock[product.id]} packs` : "Out of stock", "numeric-cell");
        view.body.append(row);
      });
    });
    stockPanel.append(view.wrapper);
    retailerWorkspace.append(supplyPanel, stockPanel);
  };

  const renderAdmin = () => {
    adminWorkspace.replaceChildren();
    const noticePanel = panel("Send notice to customers");
    const form = make("form", "role-form");
    form.noValidate = true;
    const messageInput = make("textarea");
    messageInput.rows = 3;
    const messageField = field(form, "Message (simulated email)", "adminNotice", messageInput, true);
    const formMessage = make("p", "form-success");
    formMessage.setAttribute("role", "status");
    const submit = make("button", "primary-button", "Send notice");
    submit.type = "submit";
    form.append(formMessage, submit);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      setError(messageField, "");
      formMessage.textContent = "";
      const message = messageInput.value.trim();
      if (!message) {
        setError(messageField, "Enter a message.");
        messageInput.focus();
        return;
      }
      if (!app.addAdminNotice(message)) {
        formMessage.className = "form-error";
        formMessage.textContent = "The notice could not be saved in this browser.";
        return;
      }
      form.reset();
      renderAdmin();
      const successMessage = adminWorkspace.querySelector(".role-form > .form-success");
      successMessage.textContent = "Notice saved. Customers will see it on the Shop screen.";
    });
    const latestNotice = app.adminNotices[app.adminNotices.length - 1];
    if (latestNotice) {
      const latest = make("p", "latest-notice", `Latest notice · ${formatDate(latestNotice.date)}: ${latestNotice.message}`);
      form.append(latest);
    }
    noticePanel.append(form);

    const complaintsPanel = panel("All complaints and reviews");
    const entries = app.complaints.slice().sort((left, right) => new Date(right.date) - new Date(left.date));
    if (!entries.length) {
      complaintsPanel.append(make("p", "empty-note", "No complaints or reviews have been submitted yet."));
    } else {
      const view = table(["Type", "Shop", "Order", "Customer", "Date", "Status", "Message"]);
      entries.forEach((entry) => {
        const shop = app.getShop(entry.shopId);
        const row = view.makeRow();
        addCell(row, entry.type);
        addCell(row, shop ? shop.name : entry.shopId);
        addCell(row, entry.orderLabel || entry.orderId || "General");
        addCell(row, entry.customerAadhaarLastFour ? `•••• ${entry.customerAadhaarLastFour}` : "Masked identity");
        addCell(row, formatDate(entry.date));
        const statusCell = addCell(row, "");
        statusCell.append(statusPill(entry.status));
        addCell(row, `${entry.rating ? `${entry.rating} / 5 · ` : ""}${entry.message}`);
        view.body.append(row);
      });
      complaintsPanel.append(view.wrapper);
    }
    adminWorkspace.append(noticePanel, complaintsPanel);
  };

  const renderActiveRole = () => {
    if (document.querySelector("#demoRole").value === "customer"
      && !document.querySelector("#complaintsSection").hidden) renderCustomerComplaints();
    if (document.querySelector("#demoRole").value === "retailer"
      && !document.querySelector("#retailerSection").hidden) renderRetailer();
    if (document.querySelector("#demoRole").value === "admin"
      && !document.querySelector("#adminSection").hidden) renderAdmin();
  };
  document.querySelectorAll(".nav-button").forEach((button) => button.addEventListener("click", renderActiveRole));
  document.querySelector("#demoRole").addEventListener("change", renderActiveRole);
})();
