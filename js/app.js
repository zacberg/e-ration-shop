const loginForm = document.querySelector("#loginForm");
const loginScreen = document.querySelector("#loginScreen");
const appShell = document.querySelector("#appShell");
const aadhaarInput = document.querySelector("#aadhaarNumber");
const otpInput = document.querySelector("#otp");
const loginError = document.querySelector("#loginError");
const navigationButtons = document.querySelectorAll(".nav-button");
const sections = document.querySelectorAll("#appShell main section");
const roleSelector = document.querySelector("#demoRole");
const shopList = document.querySelector("#shopList");
const shopStatus = document.querySelector("#shopStatus");
const shopPrompt = document.querySelector("#shopPrompt");
const productControls = document.querySelector("#productControls");
const productList = document.querySelector("#productList");
const productSearch = document.querySelector("#productSearch");
const filterButtons = document.querySelectorAll(".filter-button");
const basketItems = document.querySelector("#basketItems");
const basketEmpty = document.querySelector("#basketEmpty");
const basketTotal = document.querySelector("#basketTotal");
const weightText = document.querySelector("#weightText");
const weightProgress = document.querySelector("#weightProgress");
const basketMessage = document.querySelector("#basketMessage");
const checkoutButton = document.querySelector("#checkoutButton");
const orderList = document.querySelector("#orderList");
const checkoutOverlay = document.querySelector("#checkoutOverlay");
const checkoutForm = document.querySelector("#checkoutForm");
const deliveryAddress = document.querySelector("#deliveryAddress");
const paymentDemo = document.querySelector("#paymentDemo");
const paymentStatus = document.querySelector("#paymentStatus");
const checkoutError = document.querySelector("#checkoutError");
const simulatePaymentButton = document.querySelector("#simulatePaymentButton");
const cancelCheckoutButton = document.querySelector("#cancelCheckoutButton");
const resetDemoButton = document.querySelector("#resetDemoButton");
const storageMessage = document.querySelector("#storageMessage");
const rationAadhaar = document.querySelector("#rationAadhaar");
const rationShop = document.querySelector("#rationShop");
const rationWeight = document.querySelector("#rationWeight");
const rationProgress = document.querySelector("#rationProgress");
const adminNoticeBanner = document.querySelector("#adminNoticeBanner");
const adminNoticeMessage = document.querySelector("#adminNoticeMessage");

const products = window.shopData.products;
const STORAGE_KEY = "e-ration-shop-demo-v1";
const SHOPKEEPER_STORAGE_KEY = "e-ration-shopkeeper-v1";
const shops = window.shopData.shops;
const basket = new Map();
const shopCards = new Map();
let orders = [];
let complaints = [];
let notifications = [];
let adminNotices = [];
let selectedShop = null;
let selectedCategory = "All";
let paymentSimulated = false;
let lastFourAadhaar = "";

function getShopProduct(product) {
  const managedItem = selectedShop && window.shopkeeperData.getItem(selectedShop.id, product.id);
  if (!managedItem) {
    return product;
  }
  return {
    ...product,
    name: managedItem.itemName || product.name,
    category: managedItem.category || product.category,
    packSizeKg: managedItem.packSizeKg || product.packSizeKg,
    priceRupees: managedItem.sellingPriceRupees,
  };
}

function loadSavedData() {
  try {
    const savedJson = window.localStorage.getItem(STORAGE_KEY);
    if (savedJson === null) {
      return null;
    }

    const saved = JSON.parse(savedJson);
    const validShops = Array.isArray(saved.shops)
      && saved.shops.length === shops.length
      && shops.every((sampleShop) => {
        const savedShop = saved.shops.find((shop) => shop.id === sampleShop.id);
        return savedShop
          && typeof savedShop.name === "string"
          && typeof savedShop.address === "string"
          && typeof savedShop.hours === "string"
          && savedShop.stock
          && Object.values(savedShop.stock).every((count) => Number.isInteger(count) && count >= 0);
      });

    if (!Array.isArray(saved.orders) || !Array.isArray(saved.complaints)
      || !Array.isArray(saved.notifications) || !validShops) {
      throw new Error("Saved data has an unexpected format.");
    }

    return saved;
  } catch (error) {
    storageMessage.textContent = "Saved demo data could not be loaded. The sample data will be used.";
    return null;
  }
}

const savedData = loadSavedData();
if (savedData) {
  orders = savedData.orders;
  complaints = savedData.complaints;
  notifications = savedData.notifications;
  adminNotices = Array.isArray(savedData.adminNotices) ? savedData.adminNotices : [];
  shops.forEach((shop) => {
    const savedShop = savedData.shops.find((candidate) => candidate.id === shop.id);
    shop.name = savedShop.name;
    shop.address = savedShop.address;
    shop.hours = savedShop.hours;
    products.forEach((product) => {
      if (Number.isInteger(savedShop.stock[product.id]) && savedShop.stock[product.id] >= 0) {
        shop.stock[product.id] = savedShop.stock[product.id];
      }
    });
  });
}

function seedDemoOrders() {
  const demoNames = ["Anita Devi", "Ramesh Kumar", "Saira Begum", "Mohan Lal"];
  const productIndexes = [0, 3, 7, 14, 12, 16, 2, 9];
  shops.forEach((shop, shopIndex) => {
    productIndexes.forEach((productIndex, orderIndex) => {
      const product = products[productIndex];
      if (!product || shop.stock[product.id] < 1) {
        return;
      }
      const placedAt = new Date();
      const daysAgo = orderIndex === 5 || orderIndex === 7 ? 0 : 29 - orderIndex * 4 + shopIndex;
      placedAt.setDate(placedAt.getDate() - daysAgo);
      placedAt.setHours(orderIndex === 7 ? 20 : 10 + (orderIndex % 7), 15, 0, 0);
      const itemPrice = window.shopkeeperData.getItem(shop.id, product.id).sellingPriceRupees;
      const managedItem = window.shopkeeperData.getItem(shop.id, product.id);
      const quantity = 1;
      const orderId = `ERS-DEMO-${shopIndex + 1}-${orderIndex + 1}`;
      const totalPriceRupees = itemPrice * quantity;
      const paymentMethod = (orderIndex + shopIndex) % 2 === 0 ? "PayTM" : "Cash on delivery";
      const status = orderIndex === 6 ? "Accepted" : orderIndex === 7 ? "Placed" : "Delivered";
      orders.push({
        id: orderId,
        date: placedAt.toISOString(),
        shopId: shop.id,
        shopName: shop.name,
        customerId: `demo-customer-${(orderIndex % demoNames.length) + 1}`,
        customerName: demoNames[(orderIndex + shopIndex) % demoNames.length],
        customerAadhaarLastFour: String(1000 + shopIndex * 100 + orderIndex),
        deliveryAddress: `${12 + orderIndex} Sample Lane, ${shop.name}`,
        items: [{
          productId: product.id,
          name: managedItem.itemName || product.name,
          category: managedItem.category || product.category,
          packSizeKg: managedItem.packSizeKg || product.packSizeKg,
          quantity,
          unitPriceRupees: itemPrice,
          costPriceRupees: window.shopkeeperData.getItem(shop.id, product.id).costPriceRupees,
          lineTotalRupees: totalPriceRupees,
        }],
        totalWeightKg: managedItem.packSizeKg || product.packSizeKg,
        totalPriceRupees,
        paymentMethod,
        paymentStatus: paymentMethod === "PayTM" ? "Paid" : status === "Delivered" ? "Collected" : "Pending",
        status,
        statusHistory: [{ status, date: placedAt.toISOString(), note: "Demo order" }],
      });
      shop.stock[product.id] -= quantity;
    });
  });
}

if (!savedData) {
  seedDemoOrders();
}

function saveData() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
      orders,
      complaints,
      notifications,
      adminNotices,
      shops: shops.map(({ id, name, address, hours, stock }) => ({ id, name, address, hours, stock })),
    }));
    storageMessage.textContent = "";
    return true;
  } catch (error) {
    storageMessage.textContent = "Could not save demo data in this browser. Changes may not persist after reload.";
    return false;
  }
}

function selectSection(button) {
  const selectedRole = roleSelector.value;

  sections.forEach((section) => {
    section.hidden = section.dataset.role !== selectedRole || section.id !== button.dataset.section;
  });

  navigationButtons.forEach((navButton) => {
    navButton.hidden = navButton.dataset.role !== selectedRole;
    const isActive = navButton === button;
    navButton.classList.toggle("active", isActive);

    if (isActive) {
      navButton.setAttribute("aria-current", "page");
    } else {
      navButton.removeAttribute("aria-current");
    }
  });
}

navigationButtons.forEach((button) => {
  button.addEventListener("click", () => {
    if (button.dataset.role === roleSelector.value) {
      selectSection(button);
      if (button.dataset.section === "ordersSection") {
        renderOrders();
      }
    }
  });
});

roleSelector.addEventListener("change", () => {
  const firstRoleButton = Array.from(navigationButtons)
    .find((button) => button.dataset.role === roleSelector.value);
  selectSection(firstRoleButton);
});

function formatPrice(price) {
  return `₹${price}`;
}

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

function createProductImage(product, className) {
  const imageFrame = createElement("div", className);
  const image = createElement("img");
  image.src = product.image;
  image.alt = product.imageAlt;
  image.addEventListener("error", () => {
    imageFrame.replaceChildren(createElement("span", "image-fallback", product.name));
  }, { once: true });
  imageFrame.append(image);
  return imageFrame;
}

function renderShops() {
  shopList.replaceChildren();
  shopCards.clear();
  shops.forEach((shop) => {
    const selected = selectedShop && selectedShop.id === shop.id;
    const card = createElement("article", selected ? "shop-card selected" : "shop-card");
    card.append(createElement("h4", "", shop.name));
    card.append(createElement("p", "", shop.address));
    card.append(createElement("p", "", `Hours: ${shop.hours}`));
    const button = createElement("button", "secondary-button", selected ? "Selected shop" : "Choose this shop");
    button.type = "button";
    button.disabled = Boolean(selected);
    button.addEventListener("click", () => chooseShop(shop));
    card.append(button);
    shopList.append(card);
    shopCards.set(shop.id, card);
  });
}

function renderAdminNotice() {
  const latestNotice = adminNotices[adminNotices.length - 1];
  adminNoticeBanner.hidden = !latestNotice;
  adminNoticeMessage.textContent = latestNotice ? latestNotice.message : "";
}

function chooseShop(shop) {
  const changingShop = selectedShop && selectedShop.id !== shop.id;
  selectedShop = shop;
  basket.clear();
  selectedCategory = "All";
  productSearch.value = "";
  filterButtons.forEach((button) => {
    const isSelected = button.dataset.category === selectedCategory;
    button.classList.toggle("active", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  });

  shops.forEach((availableShop) => {
    const selected = availableShop.id === selectedShop.id;
    const card = shopCards.get(availableShop.id);
    card.classList.toggle("selected", selected);
    const chooseButton = card.querySelector("button");
    chooseButton.textContent = selected ? "Selected shop" : "Choose this shop";
    chooseButton.disabled = selected;
  });

  shopPrompt.hidden = true;
  productControls.hidden = false;
  shopStatus.textContent = changingShop ? "Basket cleared because you selected a different shop." : "";
  basketMessage.textContent = "";
  renderProducts();
  renderBasket();
  renderOrders();
}

function renderProducts() {
  productList.replaceChildren();
  if (!selectedShop) {
    return;
  }

  const searchTerm = productSearch.value.trim().toLocaleLowerCase();
  const visibleProducts = products.filter((product) => {
    const managedItem = window.shopkeeperData.getItem(selectedShop.id, product.id);
    const itemName = managedItem?.itemName || product.name;
    const category = managedItem?.category || product.category;
    const matchesCategory = selectedCategory === "All" || category === selectedCategory;
    const matchesSearch = `${itemName} ${category}`.toLocaleLowerCase().includes(searchTerm);
    return managedItem?.active !== false && matchesCategory && matchesSearch;
  });

  if (visibleProducts.length === 0) {
    productList.append(createElement("p", "no-products", "No products match."));
    return;
  }

  visibleProducts.forEach((product) => {
    const stockCount = selectedShop.stock[product.id];
    const managedItem = window.shopkeeperData.getItem(selectedShop.id, product.id);
    const shopProduct = getShopProduct(product);
    const sellingPrice = shopProduct.priceRupees;
    const card = createElement("article", "product-card");
    card.append(createProductImage(shopProduct, "product-photo"));
    card.append(createElement("h4", "", shopProduct.name));
    card.append(createElement("p", "product-weight", `${shopProduct.packSizeKg} kg`));
    card.append(createElement("p", "product-category", shopProduct.category));
    card.append(createElement("p", "product-price", formatPrice(sellingPrice)));
    card.append(createElement("p", stockCount === 0 ? "stock-count out-of-stock" : "stock-count",
      stockCount === 0 ? "Out of stock" : `Stock: ${stockCount} packs`));

    const addButton = createElement("button", "primary-button add-button", "Add");
    addButton.type = "button";
    addButton.setAttribute("aria-label", `Add one pack of ${shopProduct.name}`);
    addButton.disabled = stockCount === 0;
    addButton.addEventListener("click", () => addToBasket(shopProduct));
    card.append(addButton);
    productList.append(card);
  });
}

function getOrderedWeight() {
  return orders.reduce((weight, order) => {
    const belongsToCustomer = order.customerAadhaarLastFour
      ? order.customerAadhaarLastFour === lastFourAadhaar
      : true;
    return belongsToCustomer && order.status !== "Cancelled" && order.status !== "Rejected"
      ? weight + order.totalWeightKg
      : weight;
  }, 0);
}

function addToBasket(product) {
  const quantity = basket.get(product.id) || 0;
  if (quantity >= selectedShop.stock[product.id]) {
    basketMessage.textContent = `Shop stock limit reached for ${product.name}.`;
    return;
  }

  const shopProduct = getShopProduct(product);
  const nextWeight = getOrderedWeight() + getBasketWeight() + shopProduct.packSizeKg;
  if (nextWeight > 35) {
    basketMessage.textContent = `Adding ${shopProduct.name} would exceed the 35 kg limit, including placed orders.`;
    return;
  }

  basket.set(product.id, quantity + 1);
  basketMessage.textContent = "";
  renderBasket();
}

function removeFromBasket(product) {
  const quantity = basket.get(product.id) || 0;
  if (quantity <= 1) {
    basket.delete(product.id);
  } else {
    basket.set(product.id, quantity - 1);
  }
  basketMessage.textContent = "";
  renderBasket();
}

function getBasketWeight() {
  return products.reduce((weight, product) => {
    return weight + getShopProduct(product).packSizeKg * (basket.get(product.id) || 0);
  }, 0);
}

function syncBasketToShopLimits() {
  if (!selectedShop || basket.size === 0) {
    return false;
  }
  let changed = false;
  products.forEach((product) => {
    const quantity = basket.get(product.id) || 0;
    const available = selectedShop.stock[product.id] || 0;
    if (quantity > available) {
      if (available === 0) {
        basket.delete(product.id);
      } else {
        basket.set(product.id, available);
      }
      changed = true;
    }
  });
  while (getOrderedWeight() + getBasketWeight() > 35 && basket.size > 0) {
    const product = [...products].reverse().find((item) => basket.has(item.id));
    const quantity = basket.get(product.id);
    if (quantity <= 1) {
      basket.delete(product.id);
    } else {
      basket.set(product.id, quantity - 1);
    }
    changed = true;
  }
  if (changed) {
    basketMessage.textContent = "Basket quantities were adjusted because shop stock or pack sizes changed.";
  }
  return changed;
}

function renderBasket() {
  basketItems.replaceChildren();
  let total = 0;

  products.forEach((product) => {
    const quantity = basket.get(product.id) || 0;
    if (quantity === 0) {
      return;
    }

    const shopProduct = getShopProduct(product);
    const sellingPrice = shopProduct.priceRupees;
    total += quantity * sellingPrice;
    const item = createElement("li", "basket-item");
    item.append(createProductImage(shopProduct, "basket-thumbnail"));
    const details = createElement("div", "basket-item-details");
    details.append(createElement("strong", "", shopProduct.name));
    details.append(createElement("span", "", `${quantity} × ${shopProduct.packSizeKg} kg pack · ${formatPrice(quantity * sellingPrice)}`));
    item.append(details);

    const controls = createElement("div", "quantity-controls");
    const minusButton = createElement("button", "quantity-button", "−");
    minusButton.type = "button";
    minusButton.setAttribute("aria-label", `Remove one pack of ${shopProduct.name}`);
    minusButton.addEventListener("click", () => removeFromBasket(product));
    const quantityLabel = createElement("span", "quantity-count", String(quantity));
    const plusButton = createElement("button", "quantity-button", "+");
    plusButton.type = "button";
    plusButton.setAttribute("aria-label", `Add one pack of ${shopProduct.name}`);
    plusButton.addEventListener("click", () => addToBasket(product));
    controls.append(minusButton, quantityLabel, plusButton);
    item.append(controls);
    basketItems.append(item);
  });

  const weight = getOrderedWeight() + getBasketWeight();
  const hasItems = basket.size > 0;
  basketEmpty.hidden = hasItems;
  basketTotal.textContent = formatPrice(total);
  weightText.textContent = `${weight} kg used out of 35 kg`;
  weightProgress.value = weight;
  weightProgress.textContent = `${weight} / 35 kg`;
  const deliveryEnabled = !selectedShop
    || window.shopkeeperData.getProfile(selectedShop.id).deliveryEnabled !== false;
  checkoutButton.disabled = !hasItems || !deliveryEnabled;
  if (selectedShop && !deliveryEnabled) {
    basketMessage.textContent = "Delivery is temporarily unavailable at this shop.";
  }

  const remainingWeight = Math.max(0, 35 - weight);
  rationAadhaar.textContent = lastFourAadhaar ? `•••• •••• ${lastFourAadhaar}` : "Not signed in";
  rationShop.textContent = selectedShop ? selectedShop.name : "Choose a shop";
  rationWeight.textContent = `${remainingWeight} kg left of 35 kg`;
  rationProgress.value = weight;
  rationProgress.textContent = `${weight} / 35 kg used`;
  rationProgress.setAttribute("aria-label", `${weight} kg used out of 35 kg`);
}

function renderOrders() {
  orderList.replaceChildren();

  const customerOrders = orders.filter((order) => {
    return !order.customerAadhaarLastFour || order.customerAadhaarLastFour === lastFourAadhaar;
  });
  if (customerOrders.length === 0) {
    orderList.append(createElement("p", "", "Your orders will appear here."));
    return;
  }

  [...customerOrders].reverse().forEach((order) => {
    const card = createElement("article", "order-card");
    card.append(createElement("h3", "", `Order ${order.id}`));
    card.append(createElement("p", "", `Placed ${new Date(order.date).toLocaleString()}`));
    card.append(createElement("p", "", `Shop: ${order.shopName}`));
    card.append(createElement("p", "", `Delivery address: ${order.deliveryAddress}`));
    card.append(createElement("p", "", `Payment: ${order.paymentMethod}`));
    const statusClasses = {
      Processing: "processing",
      Placed: "placed",
      Accepted: "accepted",
      Packed: "packed",
      "Out for delivery": "out-for-delivery",
      "Out for Delivery": "out-for-delivery",
      Delivered: "delivered",
      Rejected: "rejected",
      Cancelled: "cancelled",
    };
    const status = createElement("span", `status-pill ${statusClasses[order.status] || ""}`, order.status);
    card.append(status);
    const itemList = createElement("ul", "order-items");
    order.items.forEach((item) => {
      itemList.append(createElement("li", "", `${item.name} — ${item.quantity} × ${item.packSizeKg} kg · ${formatPrice(item.lineTotalRupees)}`));
    });
    card.append(itemList);
    card.append(createElement("p", "order-summary", `${order.totalWeightKg} kg · Total ${formatPrice(order.totalPriceRupees)}`));
    orderList.append(card);
  });
}

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    selectedCategory = button.dataset.category;
    filterButtons.forEach((filterButton) => {
      const isSelected = filterButton === button;
      filterButton.classList.toggle("active", isSelected);
      filterButton.setAttribute("aria-pressed", String(isSelected));
    });
    renderProducts();
  });
});

productSearch.addEventListener("input", renderProducts);

loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  loginError.hidden = true;
  loginError.textContent = "";

  if (!/^\d{12}$/.test(aadhaarInput.value)) {
    loginError.textContent = "Enter your 12-digit Aadhaar number.";
    loginError.hidden = false;
    aadhaarInput.focus();
    return;
  }

  if (otpInput.value !== "123456") {
    loginError.textContent = "OTP does not match. Re-enter your OTP.";
    loginError.hidden = false;
    otpInput.value = "";
    otpInput.focus();
    return;
  }

  lastFourAadhaar = aadhaarInput.value.slice(-4);
  aadhaarInput.value = "";
  loginScreen.hidden = true;
  appShell.hidden = false;
  renderBasket();
  const shopButton = Array.from(navigationButtons)
    .find((button) => button.dataset.section === "shopSection");
  selectSection(shopButton);
});

function closeCheckout() {
  checkoutOverlay.hidden = true;
  paymentSimulated = false;
  paymentStatus.textContent = "";
  checkoutError.textContent = "";
  checkoutError.hidden = true;
}

function updatePaymentPanel() {
  const selectedMethod = checkoutForm.elements.paymentMethod.value;
  paymentDemo.hidden = selectedMethod !== "PayTM";
  paymentSimulated = false;
  paymentStatus.textContent = "";
}

checkoutButton.addEventListener("click", () => {
  if (!checkoutButton.disabled) {
    checkoutError.hidden = true;
    checkoutError.textContent = "";
    updatePaymentPanel();
    checkoutOverlay.hidden = false;
    deliveryAddress.focus();
  }
});

cancelCheckoutButton.addEventListener("click", closeCheckout);

checkoutForm.querySelectorAll('input[name="paymentMethod"]').forEach((input) => {
  input.addEventListener("change", updatePaymentPanel);
});

simulatePaymentButton.addEventListener("click", () => {
  paymentSimulated = true;
  paymentStatus.textContent = "Payment simulated successfully. No money was charged.";
});

checkoutForm.addEventListener("submit", (event) => {
  event.preventDefault();
  checkoutError.hidden = true;
  checkoutError.textContent = "";

  if (!selectedShop || basket.size === 0) {
    checkoutError.textContent = "Choose a shop and add products before placing an order.";
    checkoutError.hidden = false;
    return;
  }

  if (!deliveryAddress.value.trim()) {
    checkoutError.textContent = "Enter a delivery address.";
    checkoutError.hidden = false;
    deliveryAddress.focus();
    return;
  }

  const paymentMethod = checkoutForm.elements.paymentMethod.value;
  if (paymentMethod === "PayTM" && !paymentSimulated) {
    checkoutError.textContent = "Simulate the PayTM payment before placing your order.";
    checkoutError.hidden = false;
    return;
  }

  const totalWeightKg = getBasketWeight();
  if (getOrderedWeight() + totalWeightKg > 35) {
    checkoutError.textContent = "This order would exceed the 35 kg limit, including placed orders.";
    checkoutError.hidden = false;
    return;
  }

  const items = [];
  let totalPriceRupees = 0;
  for (const product of products) {
    const quantity = basket.get(product.id) || 0;
    if (quantity === 0) {
      continue;
    }
    if (quantity > selectedShop.stock[product.id]) {
      checkoutError.textContent = `Shop stock is no longer sufficient for ${product.name}.`;
      checkoutError.hidden = false;
      renderProducts();
      return;
    }
    const shopProduct = getShopProduct(product);
    const managedItem = window.shopkeeperData.getItem(selectedShop.id, product.id);
    const unitPriceRupees = shopProduct.priceRupees;
    const lineTotalRupees = quantity * unitPriceRupees;
    totalPriceRupees += lineTotalRupees;
    items.push({
      productId: product.id,
      name: shopProduct.name,
      category: shopProduct.category,
      packSizeKg: shopProduct.packSizeKg,
      quantity,
      unitPriceRupees,
      costPriceRupees: managedItem ? managedItem.costPriceRupees : 0,
      lineTotalRupees,
    });
  }

  const placedAt = new Date();
  const orderId = `ERS-${placedAt.getTime().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
  const order = {
    id: orderId,
    date: placedAt.toISOString(),
    shopId: selectedShop.id,
    shopName: selectedShop.name,
    deliveryAddress: deliveryAddress.value.trim(),
    customerId: `aadhaar-last-four-${lastFourAadhaar}`,
    customerName: `Customer •••• ${lastFourAadhaar}`,
    customerAadhaarLastFour: lastFourAadhaar,
    items,
    totalWeightKg,
    totalPriceRupees,
    paymentMethod,
    status: "Placed",
    paymentStatus: paymentMethod === "PayTM" ? "Paid" : "Pending",
    statusHistory: [{ status: "Placed", date: placedAt.toISOString(), note: "Order placed by customer" }],
  };

  items.forEach((item) => {
    selectedShop.stock[item.productId] -= item.quantity;
  });
  orders.push(order);
  items.forEach((item) => {
    window.shopkeeperData.recordMovement(selectedShop.id, item.productId, -item.quantity, `Order ${orderId}`);
  });
  notifications.push({
    id: `notification-${orderId}`,
    date: order.date,
    type: "order",
    message: `Order ${orderId} was placed.`,
    orderId,
    shopId: selectedShop.id,
  });
  saveData();
  window.shopkeeperData.save();
  basket.clear();
  renderProducts();
  renderBasket();
  renderOrders();
  closeCheckout();
  selectSection(Array.from(navigationButtons).find((button) => button.dataset.section === "ordersSection"));
});

window.rationShopApp = {
  shops,
  products,
  get orders() { return orders; },
  get complaints() { return complaints; },
  get adminNotices() { return adminNotices; },
  get notifications() { return notifications; },
  get selectedShop() { return selectedShop; },
  get customerLastFour() { return lastFourAadhaar; },
  save: saveData,
  addComplaint(complaint) {
    complaints.push(complaint);
    const notification = {
      id: `notification-${complaint.id}`,
      date: complaint.date,
      type: "complaint",
      message: `New ${complaint.type.toLowerCase()} submitted.`,
      complaintId: complaint.id,
      shopId: complaint.shopId,
    };
    notifications.push(notification);
    if (saveData()) return true;
    complaints.pop();
    notifications.pop();
    return false;
  },
  updateComplaint(complaintId, changes) {
    const complaint = complaints.find((entry) => entry.id === complaintId);
    if (!complaint) return false;
    const previous = { ...complaint };
    Object.assign(complaint, changes);
    if (saveData()) return true;
    Object.assign(complaint, previous);
    return false;
  },
  addAdminNotice(message) {
    const notice = { id: `notice-${Date.now()}`, date: new Date().toISOString(), message };
    const previousNotices = adminNotices;
    adminNotices = [...adminNotices, notice].slice(-100);
    if (saveData()) {
      renderAdminNotice();
      return true;
    }
    adminNotices = previousNotices;
    renderAdminNotice();
    return false;
  },
  refresh() {
    syncBasketToShopLimits();
    renderShops();
    renderProducts();
    renderBasket();
    renderOrders();
    renderAdminNotice();
  },
  getShop(shopId) {
    return shops.find((shop) => shop.id === shopId);
  },
  getSellingPrice(shopId, productId) {
    const item = window.shopkeeperData.getItem(shopId, productId);
    const product = products.find((entry) => entry.id === productId);
    return item ? item.sellingPriceRupees : product.priceRupees;
  },
};

resetDemoButton.addEventListener("click", () => {
  if (!window.confirm("Reset all saved demo orders, stock, inventory, and shopkeeper data?")) {
    return;
  }
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(SHOPKEEPER_STORAGE_KEY);
    window.location.reload();
  } catch (error) {
    storageMessage.textContent = "Could not reset saved demo data in this browser.";
  }
});

renderShops();
renderBasket();
renderOrders();
renderAdminNotice();
if (!savedData) {
  saveData();
}
selectSection(Array.from(navigationButtons).find((button) => button.dataset.role === roleSelector.value));
