(() => {
  const STORAGE_KEY = "e-ration-shopkeeper-v1";
  const products = window.shopData.products;
  const shops = window.shopData.shops;
  const storageMessage = document.querySelector("#storageMessage");
  const today = new Date();
  const localDateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const dateOffset = (days) => {
    const date = new Date(today);
    date.setDate(date.getDate() + days);
    return localDateKey(date);
  };
  const makeInitialState = () => {
    const inventory = {};
    const profiles = {};
    shops.forEach((shop, shopIndex) => {
      inventory[shop.id] = {};
      profiles[shop.id] = {
        name: shop.name,
        address: shop.address,
        contact: `+91 98765 4321${shopIndex}`,
        hours: shop.hours,
        deliverySlots: "9:00 AM–12:00 PM, 2:00 PM–6:00 PM",
        deliveryEnabled: true,
        defaultReorderLevel: 3,
      };
      products.forEach((product, productIndex) => {
        const cost = Math.max(1, Math.round(product.priceRupees * 0.68));
        inventory[shop.id][product.id] = {
          costPriceRupees: cost,
          itemName: product.name,
          category: product.category,
          packSizeKg: product.packSizeKg,
          sellingPriceRupees: product.priceRupees,
          marketPriceRupees: Math.round(product.priceRupees * 1.18),
          reorderLevel: 3,
          unit: "pack",
          batch: `B${String(shopIndex + 1).padStart(2, "0")}-${String(productIndex + 1).padStart(3, "0")}`,
          expiryDate: product.category === "Pantry" ? dateOffset(productIndex === 14 ? 12 : 45 + (productIndex % 4) * 30) : "",
          active: true,
        };
      });
    });
    return {
      version: 1,
      catalog: products.map((product) => ({ ...product })),
      inventory,
      profiles,
      purchases: shops.map((shop, index) => {
        const purchaseItems = products.slice(index, index + 3).map((product) => ({
          productId: product.id,
          name: product.name,
          quantity: 25,
          costPriceRupees: Math.max(1, Math.round(product.priceRupees * 0.68)),
          lineTotalRupees: 25 * Math.max(1, Math.round(product.priceRupees * 0.68)),
        }));
        return {
          id: `PO-DEMO-${index + 1}`,
          shopId: shop.id,
          supplier: "Government Ration Depot",
          date: dateOffset(-21 + index),
          invoiceNumber: `DEPOT-2026-${index + 1}`,
          items: purchaseItems,
          totalRupees: purchaseItems.reduce((sum, item) => sum + item.lineTotalRupees, 0),
        };
      }),
      movements: [],
      activity: [],
      wastage: [],
      notifications: [],
    };
  };

  const initialState = makeInitialState();
  let state = initialState;
  let hasSavedState = false;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.version === 1 && Array.isArray(parsed.catalog)
        && parsed.inventory && parsed.profiles && Array.isArray(parsed.purchases)) {
        state = {
          ...initialState,
          ...parsed,
          catalog: parsed.catalog,
          inventory: parsed.inventory,
          profiles: parsed.profiles,
          purchases: parsed.purchases,
          movements: Array.isArray(parsed.movements) ? parsed.movements : [],
          activity: Array.isArray(parsed.activity) ? parsed.activity : [],
          wastage: Array.isArray(parsed.wastage) ? parsed.wastage : [],
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
        };
        hasSavedState = true;
      } else {
        throw new Error("Saved shopkeeper data has an unexpected format.");
      }
    }
  } catch (error) {
    if (storageMessage) {
      storageMessage.textContent = "Shopkeeper data could not be loaded. Sample settings will be used.";
    }
  }

  initialState.catalog.forEach((sampleProduct) => {
    if (!state.catalog.some((product) => product.id === sampleProduct.id)) {
      state.catalog.push({ ...sampleProduct });
    }
  });
  shops.forEach((shop, index) => {
    if (!state.profiles[shop.id]) {
      state.profiles[shop.id] = { ...initialState.profiles[shop.id] };
    }
    if (!state.inventory[shop.id]) {
      state.inventory[shop.id] = {};
    }
    if (!window.shopData.shops[index].stock) {
      window.shopData.shops[index].stock = {};
    }
  });
  state.catalog.forEach((product) => {
    shops.forEach((shop) => {
      if (!state.inventory[shop.id]) {
        state.inventory[shop.id] = {};
      }
      const defaultItem = {
          costPriceRupees: Math.max(1, Math.round(product.priceRupees * 0.68)),
          itemName: product.name,
          category: product.category,
          packSizeKg: product.packSizeKg,
          sellingPriceRupees: product.priceRupees,
          marketPriceRupees: Math.round(product.priceRupees * 1.18),
          reorderLevel: state.profiles[shop.id].defaultReorderLevel,
          unit: "pack",
          batch: "",
          expiryDate: "",
          active: true,
        };
      state.inventory[shop.id][product.id] = {
        ...defaultItem,
        ...(state.inventory[shop.id][product.id] || {}),
      };
      if (!Number.isInteger(shop.stock[product.id])) {
        shop.stock[product.id] = 0;
      }
    });
  });
  state.catalog.forEach((product) => {
    if (!products.some((knownProduct) => knownProduct.id === product.id)) {
      products.push({ ...product });
    }
  });

  function save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      if (storageMessage) {
        storageMessage.textContent = "Could not save shopkeeper data in this browser.";
      }
      return false;
    }
  }

  function createId(prefix) {
    return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  }

  function recordActivity(shopId, action, details) {
    state.activity.unshift({
      id: createId("ACT"),
      shopId,
      date: new Date().toISOString(),
      user: "Demo shopkeeper",
      action,
      details,
    });
    state.activity = state.activity.slice(0, 500);
  }

  function recordMovement(shopId, productId, change, reason, user = "Demo shopkeeper") {
    const product = state.catalog.find((item) => item.id === productId);
    const shopItem = state.inventory[shopId] && state.inventory[shopId][productId];
    state.movements.unshift({
      id: createId("MOV"),
      shopId,
      date: new Date().toISOString(),
      productId,
      itemName: shopItem?.itemName || (product ? product.name : productId),
      change,
      reason,
      user,
    });
  }

  function addProduct(product, shopId) {
    state.catalog.push(product);
    state.inventory[shopId][product.id] = {
      costPriceRupees: product.costPriceRupees,
      itemName: product.name,
      category: product.category,
      packSizeKg: product.packSizeKg,
      sellingPriceRupees: product.priceRupees,
      marketPriceRupees: product.marketPriceRupees || product.priceRupees,
      reorderLevel: product.reorderLevel,
      unit: product.unit || "pack",
      batch: product.batch || "",
      expiryDate: product.expiryDate || "",
      active: true,
    };
    shops.forEach((shop) => {
      if (shop.id !== shopId) {
        state.inventory[shop.id][product.id] = {
          costPriceRupees: product.costPriceRupees,
          itemName: product.name,
          category: product.category,
          packSizeKg: product.packSizeKg,
          sellingPriceRupees: product.priceRupees,
          marketPriceRupees: product.marketPriceRupees || product.priceRupees,
          reorderLevel: state.profiles[shop.id].defaultReorderLevel,
          unit: product.unit || "pack",
          batch: "",
          expiryDate: "",
          active: false,
        };
        shop.stock[product.id] = 0;
      }
    });
    shops.find((shop) => shop.id === shopId).stock[product.id] = product.openingStock;
    window.shopData.products.push(product);
  }

  window.shopkeeperData = {
    get state() { return state; },
    shops,
    products: state.catalog,
    save,
    createId,
    recordActivity,
    recordMovement,
    addProduct,
    getItem(shopId, productId) {
      return state.inventory[shopId]?.[productId];
    },
    getProfile(shopId) {
      return state.profiles[shopId];
    },
    setProfile(shopId, profile) {
      state.profiles[shopId] = profile;
      const shop = shops.find((item) => item.id === shopId);
      shop.name = profile.name;
      shop.address = profile.address;
      shop.hours = profile.hours;
    },
    syncShopCard() {
      if (window.rationShopApp) {
        window.rationShopApp.refresh();
      }
    },
  };

  if (!hasSavedState) save();
})();
