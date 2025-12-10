// Canteen Menu & Cart - Simple Version

const LS_CART_KEY = "canteen_cart";

let MENU_ITEMS = [];
let promoCode = null; // current promo in this session only

// ------- Local Storage (Cart) -------

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem(LS_CART_KEY)) || [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(LS_CART_KEY, JSON.stringify(cart));
}

// ------- Cart Operations -------

function addToCart(id) {
  const cart = loadCart();
  const found = cart.find((c) => c.id === id);
  if (found) {
    found.qty++;
  } else {
    cart.push({ id, qty: 1 });
  }
  saveCart(cart);
  renderCart();
}

function changeQty(id, delta) {
  let cart = loadCart();
  cart = cart
    .map((c) => (c.id === id ? { ...c, qty: c.qty + delta } : c))
    .filter((c) => c.qty > 0);
  saveCart(cart);
  renderCart();
}

function clearCart() {
  saveCart([]);
  promoCode = null;
  $("#promo-code").val("");
  $("#promo-msg").text("");
  renderCart();
}

// ------- Helpers -------

function getItemById(id) {
  return MENU_ITEMS.find((m) => m.id === id);
}

// Calculate subtotal, discount, total using current promoCode
function calcTotals(subtotal) {
  let discount = 0;

  if (promoCode === "STUDENT10") {
    discount = Math.round(subtotal * 0.1); // 10%
  } else if (promoCode === "FIRST50" && subtotal >= 300) {
    discount = 50; // flat 50
  }

  const total = Math.max(subtotal - discount, 0);
  return { subtotal, discount, total };
}

// ------- Menu Rendering + Filters -------

function filterMenu() {
  const typeFilter = $("#type-filter").val(); // all / veg / nonveg
  const maxPrice = parseInt($("#max-price").val(), 10);

  let list = MENU_ITEMS.filter((m) => m.price <= maxPrice);

  if (typeFilter !== "all") {
    list = list.filter((m) => m.type === typeFilter);
  }

  renderMenu(list);
}

function renderMenu(list) {
  const $wrap = $("#menu-list").empty();

  if (!list.length) {
    $("#menu-empty").prop("hidden", false);
    return;
  }
  $("#menu-empty").prop("hidden", true);

  list.forEach((item) => {
    const badgeClass = item.type === "veg" ? "veg" : "nonveg";
    const badgeText = item.type === "veg" ? "Veg" : "Non-Veg";

    const $card = $(`
      <article class="card">
        <header>
          <h3>${item.name}</h3>
          <span class="badge ${badgeClass}">${badgeText}</span>
        </header>
        <p>${item.desc}</p>
        <p class="price">₹${item.price}</p>
        <button class="btn primary btn-add" data-id="${item.id}">Add to Cart</button>
      </article>
    `);

    $wrap.append($card);
  });
}

// ------- Cart Rendering -------

function renderCart() {
  const cart = loadCart();
  const $cart = $("#cart-items").empty();

  if (!cart.length) {
    $("#cart-empty").show();
    $(".cart-summary").prop("hidden", true);
    $("#btn-receipt, #btn-download-json, #btn-clear-cart").prop("disabled", true);
    return;
  }

  $("#cart-empty").hide();
  $(".cart-summary").prop("hidden", false);
  $("#btn-receipt, #btn-download-json, #btn-clear-cart").prop("disabled", false);

  let subtotal = 0;

  cart.forEach((c) => {
    const item = getItemById(c.id);
    if (!item) return;
    const lineTotal = item.price * c.qty;
    subtotal += lineTotal;

    const $row = $(`
      <div class="cart-item">
        <span class="name">${item.name}</span>
        <button class="btn btn-minus" data-id="${c.id}">-</button>
        <span class="qty">${c.qty}</span>
        <button class="btn btn-plus" data-id="${c.id}">+</button>
        <span>₹${lineTotal}</span>
      </div>
    `);
    $cart.append($row);
  });

  const totals = calcTotals(subtotal);

  $("#subtotal").text(totals.subtotal);
  $("#discount").text(totals.discount);
  $("#total").text(totals.total);
}

// ------- Promo Code -------

function applyPromoCode() {
  const code = $("#promo-code").val().trim().toUpperCase();
  const cart = loadCart();

  if (!cart.length) {
    $("#promo-msg").text("Add items in cart first.");
    promoCode = null;
    renderCart();
    return;
  }

  if (code === "STUDENT10" || code === "FIRST50") {
    promoCode = code;
    $("#promo-msg").text(
      code === "STUDENT10"
        ? "STUDENT10: 10% discount on total."
        : "FIRST50: ₹50 off on bill ≥ ₹300."
    );
  } else if (code === "") {
    promoCode = null;
    $("#promo-msg").text("Promo cleared.");
  } else {
    promoCode = null;
    $("#promo-msg").text("Invalid promo code.");
  }

  renderCart();
}

// ------- Order Object (for receipt & JSON) -------

function buildCurrentOrder() {
  const cart = loadCart();
  const items = [];
  let subtotal = 0;

  cart.forEach((c) => {
    const item = getItemById(c.id);
    if (!item) return;
    const lineTotal = item.price * c.qty;
    subtotal += lineTotal;
    items.push({
      id: item.id,
      name: item.name,
      price: item.price,
      qty: c.qty,
      line_total: lineTotal
    });
  });

  const totals = calcTotals(subtotal);

  return {
    order_id: "ORD-" + Date.now(),
    date_time: new Date().toISOString(),
    items,
    subtotal: totals.subtotal,
    discount: totals.discount,
    total: totals.total,
    promo: promoCode
  };
}

// ------- Receipt & JSON Download -------

function showReceipt() {
  const cart = loadCart();
  if (!cart.length) return;

  const order = buildCurrentOrder();
  const $body = $("#receipt-body").empty();
  const $list = $("<ul></ul>");

  order.items.forEach((it) => {
    $list.append(
      `<li><span>${it.name} x ${it.qty}</span><span>₹${it.line_total}</span></li>`
    );
  });

  $body.append($list);
  $body.append(`<p>Subtotal: ₹${order.subtotal}</p>`);
  $body.append(`<p>Discount: -₹${order.discount}</p>`);
  $body.append(`<p><strong>Total Payable: ₹${order.total}</strong></p>`);
  if (order.promo) {
    $body.append(`<p>Promo: ${order.promo}</p>`);
  }

  $("#receipt-modal").css("display", "flex").hide().fadeIn(120);
}

function closeReceipt() {
  $("#receipt-modal").fadeOut(120, function () {
    $(this).css("display", "none");
  });
}

function downloadOrderJSON() {
  const cart = loadCart();
  if (!cart.length) return;

  const order = buildCurrentOrder();
  const data = JSON.stringify(order, null, 2);

  const blob = new Blob([data], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = order.order_id + ".json";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ------- Init -------

$(function () {
  // Load menu.json
  $.getJSON("menu.json", function (data) {
    MENU_ITEMS = data;
    filterMenu();
    renderCart();
  }).fail(function () {
    alert("Failed to load menu.json (run with Live Server or http server).");
  });

  // Filters
  $("#type-filter").on("change", filterMenu);
  $("#max-price").on("input change", function () {
    $("#max-price-value").text($(this).val());
    filterMenu();
  });

  // Add to cart
  $(document).on("click", ".btn-add", function () {
    addToCart($(this).data("id"));
  });

  // Qty buttons
  $(document).on("click", ".btn-plus", function () {
    changeQty($(this).data("id"), +1);
  });

  $(document).on("click", ".btn-minus", function () {
    changeQty($(this).data("id"), -1);
  });

  // Promo
  $("#apply-promo").on("click", applyPromoCode);

  // Receipt
  $("#btn-receipt").on("click", showReceipt);
  $("#receipt-close, #receipt-ok, .modal-backdrop").on("click", closeReceipt);

  // Download order JSON
  $("#btn-download-json").on("click", downloadOrderJSON);

  // Clear cart
  $("#btn-clear-cart").on("click", function () {
    if (confirm("Clear cart?")) clearCart();
  });
});
