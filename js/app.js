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

const products = window.shopData.products;
const STORAGE_KEY = "e-ration-shop-demo-v1";
const shops = window.shopData.shops.map((shop) => ({ ...shop, stock: { ...shop.stock } }));
const basket = new Map();
const shopCards = new Map();
let orders = [];
let complaints = [];
let notifications = [];
let selectedShop = null;
let selectedCategory = "All";
let paymentSimulated = false;
let lastFourAadhaar = "";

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

function saveData() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
      orders,
      complaints,
      notifications,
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
  shops.forEach((shop) => {
    const card = createElement("article", "shop-card");
    card.append(createElement("h4", "", shop.name));
    card.append(createElement("p", "", shop.address));
    card.append(createElement("p", "", `Hours: ${shop.hours}`));
    const button = createElement("button", "secondary-button", "Choose this shop");
    button.type = "button";
    button.addEventListener("click", () => chooseShop(shop));
    card.append(button);
    shopList.append(card);
    shopCards.set(shop.id, card);
  });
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
}

function renderProducts() {
  productList.replaceChildren();

  const searchTerm = productSearch.value.trim().toLocaleLowerCase();
  const visibleProducts = products.filter((product) => {
    const matchesCategory = selectedCategory === "All" || product.category === selectedCategory;
    const matchesSearch = `${product.name} ${product.category}`.toLocaleLowerCase().includes(searchTerm);
    return matchesCategory && matchesSearch;
  });

  if (visibleProducts.length === 0) {
    productList.append(createElement("p", "no-products", "No products match."));
    return;
  }

  visibleProducts.forEach((product) => {
    const stockCount = selectedShop.stock[product.id];
    const card = createElement("article", "product-card");
    card.append(createProductImage(product, "product-photo"));
    card.append(createElement("h4", "", product.name));
    card.append(createElement("p", "product-weight", `${product.packSizeKg} kg`));
    card.append(createElement("p", "product-category", product.category));
    card.append(createElement("p", "product-price", formatPrice(product.priceRupees)));
    card.append(createElement("p", stockCount === 0 ? "stock-count out-of-stock" : "stock-count",
      stockCount === 0 ? "Out of stock" : `Stock: ${stockCount} packs`));

    const addButton = createElement("button", "primary-button add-button", "Add");
    addButton.type = "button";
    addButton.setAttribute("aria-label", `Add one pack of ${product.name}`);
    addButton.disabled = stockCount === 0;
    addButton.addEventListener("click", () => addToBasket(product));
    card.append(addButton);
    productList.append(card);
  });
}

function getOrderedWeight() {
  return orders.reduce((weight, order) => weight + order.totalWeightKg, 0);
}

function addToBasket(product) {
  const quantity = basket.get(product.id) || 0;
  if (quantity >= selectedShop.stock[product.id]) {
    basketMessage.textContent = `Shop stock limit reached for ${product.name}.`;
    return;
  }

  const nextWeight = getOrderedWeight() + getBasketWeight() + product.packSizeKg;
  if (nextWeight > 35) {
    basketMessage.textContent = `Adding ${product.name} would exceed the 35 kg limit, including placed orders.`;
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
    return weight + product.packSizeKg * (basket.get(product.id) || 0);
  }, 0);
}

function renderBasket() {
  basketItems.replaceChildren();
  let total = 0;

  products.forEach((product) => {
    const quantity = basket.get(product.id) || 0;
    if (quantity === 0) {
      return;
    }

    total += quantity * product.priceRupees;
    const item = createElement("li", "basket-item");
    item.append(createProductImage(product, "basket-thumbnail"));
    const details = createElement("div", "basket-item-details");
    details.append(createElement("strong", "", product.name));
    details.append(createElement("span", "", `${quantity} × ${product.packSizeKg} kg pack · ${formatPrice(quantity * product.priceRupees)}`));
    item.append(details);

    const controls = createElement("div", "quantity-controls");
    const minusButton = createElement("button", "quantity-button", "−");
    minusButton.type = "button";
    minusButton.setAttribute("aria-label", `Remove one pack of ${product.name}`);
    minusButton.addEventListener("click", () => removeFromBasket(product));
    const quantityLabel = createElement("span", "quantity-count", String(quantity));
    const plusButton = createElement("button", "quantity-button", "+");
    plusButton.type = "button";
    plusButton.setAttribute("aria-label", `Add one pack of ${product.name}`);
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
  checkoutButton.disabled = !hasItems;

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

  if (orders.length === 0) {
    orderList.append(createElement("p", "", "Your orders will appear here."));
    return;
  }

  [...orders].reverse().forEach((order) => {
    const card = createElement("article", "order-card");
    card.append(createElement("h3", "", `Order ${order.id}`));
    card.append(createElement("p", "", `Placed ${new Date(order.date).toLocaleString()}`));
    card.append(createElement("p", "", `Shop: ${order.shopName}`));
    card.append(createElement("p", "", `Delivery address: ${order.deliveryAddress}`));
    card.append(createElement("p", "", `Payment: ${order.paymentMethod}`));
    const statusClasses = {
      Processing: "processing",
      "Out for delivery": "out-for-delivery",
      Delivered: "delivered",
      Rejected: "rejected",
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
    const lineTotalRupees = quantity * product.priceRupees;
    totalPriceRupees += lineTotalRupees;
    items.push({
      productId: product.id,
      name: product.name,
      category: product.category,
      packSizeKg: product.packSizeKg,
      quantity,
      unitPriceRupees: product.priceRupees,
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
    items,
    totalWeightKg,
    totalPriceRupees,
    paymentMethod,
    status: "Processing",
  };

  items.forEach((item) => {
    selectedShop.stock[item.productId] -= item.quantity;
  });
  orders.push(order);
  notifications.push({
    id: `notification-${orderId}`,
    date: order.date,
    type: "order",
    message: `Order ${orderId} is Processing.`,
    orderId,
  });
  saveData();
  basket.clear();
  renderProducts();
  renderBasket();
  renderOrders();
  closeCheckout();
  selectSection(Array.from(navigationButtons).find((button) => button.dataset.section === "ordersSection"));
});

resetDemoButton.addEventListener("click", () => {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.location.reload();
  } catch (error) {
    storageMessage.textContent = "Could not reset saved demo data in this browser.";
  }
});

renderShops();
renderBasket();
renderOrders();
selectSection(Array.from(navigationButtons).find((button) => button.dataset.role === roleSelector.value));
