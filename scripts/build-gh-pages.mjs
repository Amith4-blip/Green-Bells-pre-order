import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const outDir = path.join(rootDir, "dist-pages");
const repoUrl = (process.env.REPO_URL || "https://github.com/Amith4-blip/Green-Bells-pre-order").replace(/\/+$/, "");

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(path.join(outDir, "images", "products"), { recursive: true });

// Copy static assets and business plan deck
fs.copyFileSync(
  path.join(rootDir, "green_bells_business_plan.html"),
  path.join(outDir, "green_bells_business_plan.html")
);

const productsImgDir = path.join(rootDir, "public", "images", "products");
for (const file of fs.readdirSync(productsImgDir)) {
  fs.copyFileSync(
    path.join(productsImgDir, file),
    path.join(outDir, "images", "products", file)
  );
}

fs.writeFileSync(path.join(outDir, ".nojekyll"), "");

const PRODUCTS = [
  {
    id: "daily-harvest-box",
    name: "Daily Harvest Box",
    category: "Harvest Boxes",
    taxPct: 0,
    price: 599,
    unit: "5.5 kg Crate",
    stock: 35,
    farm: "Nelamangala Bio-Cluster (28 km)",
    farmer: "Ramesh Gowda",
    note: "Harvested 5:30 AM · Delivered in < 12 hours",
    photo: "./images/products/harvest-box.svg",
    desc: "5.5 kg curated seasonal veggies, 3 crisp greens bunches, and culinary root herbs harvested at 5:30 AM.",
  },
  {
    id: "family-wellness-crate",
    name: "Family Wellness Crate",
    category: "Harvest Boxes",
    taxPct: 0,
    price: 1099,
    unit: "12 kg Crate",
    stock: 24,
    farm: "Doddaballapura Collective (36 km)",
    farmer: "Lakshmi Narayana",
    note: "Dawn harvested · Returnable sanitized crate",
    photo: "./images/products/harvest-box.svg",
    desc: "9.0 kg organic field & leafy veggies + 3.0 kg tree-ripened fruits + fresh microgreens for families.",
  },
  {
    id: "spinach-methi-duo",
    name: "Dawn Spinach & Methi Duo",
    category: "Leafy Greens",
    taxPct: 0,
    price: 68,
    unit: "500 g",
    stock: 60,
    farm: "Nelamangala Bio-Cluster (28 km)",
    farmer: "Ramesh Gowda",
    note: "36h fresh window · 0.00 ppm residue assayed",
    photo: "./images/products/leafy-greens.svg",
    desc: "Tender baby palak and aromatic kasuri methi, ozone hydro-cleaned with zero pesticide residue.",
  },
  {
    id: "tuscan-kale",
    name: "Tuscan Kale & Red Amaranth",
    category: "Leafy Greens",
    taxPct: 0,
    price: 98,
    unit: "400 g Pack",
    stock: 40,
    farm: "Nelamangala Bio-Cluster (28 km)",
    farmer: "Ramesh Gowda",
    note: "Dawn picked · Chilled at 4°C in transit",
    photo: "./images/products/leafy-greens.svg",
    desc: "Antioxidant-rich dark Tuscan kale paired with iron-dense native red amaranth from bio-compost beds.",
  },
  {
    id: "heirloom-tomatoes",
    name: "Heirloom Desi Tomatoes",
    category: "Field Veggies",
    taxPct: 0,
    price: 64,
    unit: "1 kg",
    stock: 75,
    farm: "Doddaballapura Collective (36 km)",
    farmer: "Lakshmi Narayana",
    note: "Vine-ripened · 72h shelf freshness",
    photo: "./images/products/tomatoes.svg",
    desc: "Vine-ripened open-pollinated nattu tomatoes grown naturally without wax or artificial ripening.",
  },
  {
    id: "okra-brinjal",
    name: "Baby Okra & Purple Brinjal",
    category: "Field Veggies",
    taxPct: 0,
    price: 89,
    unit: "1 kg Combo",
    stock: 50,
    farm: "Nelamangala Bio-Cluster (28 km)",
    farmer: "Ramesh Gowda",
    note: "Morning harvest · Zero chemical spray",
    photo: "./images/products/okra-brinjal.svg",
    desc: "Snap-fresh morning-picked tender bhindi paired with heirloom glossy purple brinjal.",
  },
  {
    id: "pomegranate-papaya",
    name: "Ruby Pomegranate & Red Papaya",
    category: "Tree Fruits",
    taxPct: 0,
    price: 199,
    unit: "1.5 kg Pack",
    stock: 42,
    farm: "Doddaballapura Collective (36 km)",
    farmer: "Lakshmi Narayana",
    note: "Naturally tree-ripened · 5-day freshness",
    photo: "./images/products/fruits.svg",
    desc: "Tree-ripened Bhagwa pomegranates and honey-sweet papaya harvested without calcium carbide.",
  },
  {
    id: "kesar-mangoes",
    name: "Hay-Ripened Kesar Mangoes",
    category: "Tree Fruits",
    taxPct: 0,
    price: 349,
    unit: "2 kg Crate",
    stock: 22,
    farm: "Doddaballapura Collective (36 km)",
    farmer: "Lakshmi Narayana",
    note: "Limited seasonal batch · Orchard direct",
    photo: "./images/products/fruits.svg",
    desc: "Aromatic direct-orchard Kesar mangoes ripened naturally in paddy hay with zero ethylene spray.",
  },
  {
    id: "pure-a2-milk",
    name: "Pure A2 Gir Cow Milk",
    category: "Pure A2 Dairy",
    taxPct: 0,
    price: 95,
    unit: "1 Liter Bottle",
    stock: 90,
    farm: "Doddaballapura Collective (36 km)",
    farmer: "Lakshmi Narayana",
    note: "Morning milking · Chilled 3°C glass bottle",
    photo: "./images/products/a2-dairy.svg",
    desc: "Raw unadulterated Gir cow A2 milk chilled to 3°C in sanitized returnable glass bottles.",
  },
  {
    id: "a2-paneer",
    name: "Artisanal A2 Malai Paneer",
    category: "Pure A2 Dairy",
    taxPct: 0,
    price: 145,
    unit: "250 g Jar",
    stock: 30,
    farm: "Doddaballapura Collective (36 km)",
    farmer: "Lakshmi Narayana",
    note: "Prepared fresh daily · 48h refrigerated",
    photo: "./images/products/a2-dairy.svg",
    desc: "Fresh lemon-curdled A2 Gir paneer prepared at dawn in glass jars with zero preservatives.",
  },
  {
    id: "groundnut-oil",
    name: "Wood Cold-Pressed Groundnut Oil",
    category: "Artisanal Pantry",
    taxPct: 5,
    price: 395,
    unit: "1 Liter Bottle",
    stock: 45,
    farm: "Doddaballapura Collective (36 km)",
    farmer: "Lakshmi Narayana",
    note: "Solar ghani batch · 5% GST applicable",
    photo: "./images/products/pantry-oil-honey.svg",
    desc: "Unrefined single-origin groundnut oil pressed below 38°C in wooden lakdi ghani.",
  },
  {
    id: "honey-ghee-combo",
    name: "Raw Forest Honey & Bilona Ghee",
    category: "Artisanal Pantry",
    taxPct: 5,
    price: 890,
    unit: "500 ml Combo",
    stock: 26,
    farm: "Nelamangala Bio-Cluster (28 km)",
    farmer: "Ramesh Gowda",
    note: "Small-batch apothecary jars · 5% GST",
    photo: "./images/products/pantry-oil-honey.svg",
    desc: "Unheated wild forest honey paired with hand-churned A2 Bilona desi ghee.",
  },
];

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Green Bells — Farm-to-Home Storefront &amp; Investor Deck</title>
  <style>
    :root { --primary:#1b4332; --accent:#40916c; --mint:#d8f3dc; --bg:#f5f8f5; --text:#132a13; }
    * { box-sizing:border-box; margin:0; padding:0; }
    body { font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; background:var(--bg); color:var(--text); line-height:1.5; }
    .ribbon { background:var(--primary); color:#d8f3dc; font-size:12px; padding:8px 16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; }
    .ribbon a { color:#fff; background:rgba(255,255,255,.14); padding:4px 10px; border-radius:6px; text-decoration:none; font-weight:700; }
    header { background:#fff; border-bottom:1px solid #d1e7dd; padding:14px 20px; position:sticky; top:0; z-index:20; }
    .header-inner { max-width:1160px; margin:auto; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; }
    .brand { display:flex; align-items:center; gap:10px; font-weight:800; color:var(--primary); font-size:16px; }
    .logo { width:36px; height:36px; border-radius:10px; background:linear-gradient(135deg,#1b4332,#40916c); color:#fff; display:flex; align-items:center; justify-content:center; font-weight:800; }
    .btn { border:0; cursor:pointer; border-radius:10px; padding:9px 14px; font-weight:700; font-size:13px; text-decoration:none; display:inline-flex; align-items:center; gap:6px; }
    .btn-primary { background:var(--primary); color:#fff; }
    .btn-outline { background:#fff; border:1px solid #b7e4c7; color:var(--primary); }
    .wrap { max-width:1160px; margin:24px auto; padding:0 16px 80px; }
    .hero { background:linear-gradient(135deg,#0d2818,#1b4332,#2d6a4f); color:#fff; border-radius:20px; padding:28px; margin-bottom:20px; }
    .hero h1 { font-size:28px; margin:8px 0; }
    .hero p { font-size:14px; color:#d8f3dc; max-width:680px; }
    .notice { background:#fefce8; border:1px solid #fde047; color:#713f12; border-radius:12px; padding:12px 14px; font-size:13px; margin-bottom:18px; }
    .controls { display:flex; gap:10px; flex-wrap:wrap; margin-bottom:18px; align-items:center; }
    .search { flex:1; min-width:220px; padding:10px 14px; border-radius:12px; border:1px solid #cbd5e1; font-size:14px; }
    .pills { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:18px; }
    .pill { border:1px solid #cbd5e1; background:#fff; padding:7px 14px; border-radius:10px; font-size:12px; font-weight:700; cursor:pointer; color:#334155; }
    .pill.active { background:var(--primary); color:#fff; border-color:var(--primary); }
    .grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(270px,1fr)); gap:16px; }
    .card { background:#fff; border:1px solid #e2e8f0; border-radius:16px; padding:14px; display:flex; flex-direction:column; justify-content:space-between; }
    .card img { width:100%; height:160px; object-fit:cover; border-radius:12px; background:#f0fdf4; margin-bottom:10px; }
    .cat-tag { font-size:11px; font-weight:700; color:#1b4332; background:#d8f3dc; padding:3px 8px; border-radius:6px; display:inline-block; margin-bottom:6px; }
    .card h3 { font-size:15px; margin-bottom:4px; }
    .farm { font-size:12px; color:#1b4332; background:#f0fdf4; border-radius:8px; padding:8px; margin:8px 0; }
    .price-row { display:flex; justify-content:space-between; align-items:center; border-top:1px solid #f1f5f9; padding-top:10px; margin-top:8px; }
    .price { font-size:16px; font-weight:800; color:var(--primary); }
    .drawer { position:fixed; right:0; top:0; bottom:0; width:min(420px,100vw); background:#fff; box-shadow:-8px 0 30px rgba(0,0,0,.2); z-index:40; display:none; flex-direction:column; }
    .drawer.open { display:flex; }
    .drawer-head { background:var(--primary); color:#fff; padding:16px; display:flex; justify-content:space-between; align-items:center; }
    .drawer-body { flex:1; overflow:auto; padding:16px; font-size:13px; }
    .drawer-foot { border-top:1px solid #e2e8f0; padding:14px 16px; background:#f8fafc; }
    input, textarea { width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:8px; margin-top:4px; margin-bottom:10px; font-size:13px; }
    .cart-item { display:flex; justify-content:space-between; align-items:center; border:1px solid #e2e8f0; border-radius:10px; padding:8px 10px; margin-bottom:8px; }
    .receipt { background:#f0fdf4; border:1px solid #86efac; border-radius:12px; padding:14px; }
  </style>
</head>
<body>
  <div class="ribbon">
    <span>Green Bells Farm-to-Home · Zero-Chemical Dawn Harvest · Free delivery ₹499+</span>
    <a href="./green_bells_business_plan.html" target="_blank" rel="noreferrer">Open Investor Business Plan Deck</a>
  </div>
  <header>
    <div class="header-inner">
      <div class="brand">
        <div class="logo">GB</div>
        <div>
          <div>GREEN BELLS</div>
          <div style="font-size:11px;font-weight:600;color:#40916c;">GitHub Pages Interactive Preview</div>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <a class="btn btn-outline" href="./green_bells_business_plan.html" target="_blank" rel="noreferrer">Business Plan</a>
        <a class="btn btn-outline" href="${repoUrl}" target="_blank" rel="noreferrer">Full-Stack Repo</a>
        <button class="btn btn-primary" onclick="toggleCart(true)">Cart (<span id="cart-count">0</span> · ₹<span id="cart-total-btn">0</span>)</button>
      </div>
    </div>
  </header>

  <main class="wrap">
    <section class="hero">
      <div style="font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#b7e4c7;">Direct from Partner Farms</div>
      <h1>Pure Harvest. Delivered Fresh From Soil to Home.</h1>
      <p>Browse dawn-harvested vegetables, A2 Gir dairy, and artisanal pantry items from Bengaluru partner farms. Orders ₹499+ qualify for free delivery (₹39 flat fee below ₹499; 5% GST on packaged pantry items).</p>
    </section>

    <div class="notice">
      <strong>Static GitHub Pages Mode:</strong> GitHub Pages hosts static files only. Cart &amp; sample receipt preview run locally in your browser here; for full-stack Prisma SQLite persistence, Farmer/Admin RBAC portals, and Google Sheets sync, run the Next.js server from <a href="${repoUrl}" target="_blank" rel="noreferrer">the repository</a>.
    </div>

    <div class="controls">
      <input id="search" class="search" type="search" placeholder="Search greens, tomatoes, A2 milk, honey, or farm name..." oninput="renderProducts()" />
    </div>
    <div id="pills" class="pills"></div>
    <div id="grid" class="grid"></div>
  </main>

  <aside id="drawer" class="drawer" aria-label="Shopping Cart">
    <div class="drawer-head">
      <strong>Harvest Cart &amp; Receipt Preview</strong>
      <button class="btn btn-outline" style="padding:4px 10px;" onclick="toggleCart(false)">Close</button>
    </div>
    <div class="drawer-body" id="drawer-body"></div>
    <div class="drawer-foot" id="drawer-foot"></div>
  </aside>

  <script>
    const PRODUCTS = ${JSON.stringify(PRODUCTS)};
    const CATEGORIES = ["All", ...new Set(PRODUCTS.map(p => p.category))];
    let activeCat = "All";
    let cart = {};
    try { cart = JSON.parse(localStorage.getItem("gb_gh_cart") || "{}") || {}; } catch { cart = {}; }

    function esc(value) {
      return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[ch]));
    }

    function saveCart() { localStorage.setItem("gb_gh_cart", JSON.stringify(cart)); }

    function calcPricing() {
      let subtotal = 0, tax = 0, count = 0;
      for (const p of PRODUCTS) {
        const q = cart[p.id] || 0;
        if (q > 0) {
          count += q;
          const line = p.price * q;
          subtotal += line;
          tax += (line * p.taxPct) / 100;
        }
      }
      const delivery = subtotal === 0 || subtotal >= 499 ? 0 : 39;
      tax = Math.round(tax);
      return { count, subtotal, delivery, tax, total: subtotal + delivery + tax };
    }

    function renderPills() {
      document.getElementById("pills").innerHTML = CATEGORIES.map(c =>
        '<button class="pill ' + (c === activeCat ? 'active' : '') + '" onclick="setCat(\\'' + c + '\\')">' + c + '</button>'
      ).join("");
    }

    function setCat(c) { activeCat = c; renderPills(); renderProducts(); }

    function addQty(id, delta) {
      const p = PRODUCTS.find(x => x.id === id);
      const next = Math.max(0, Math.min(p.stock, (cart[id] || 0) + delta));
      if (next === 0) delete cart[id]; else cart[id] = next;
      saveCart(); renderProducts(); renderCart();
    }

    function renderProducts() {
      const q = document.getElementById("search").value.trim().toLowerCase();
      const list = PRODUCTS.filter(p =>
        (activeCat === "All" || p.category === activeCat) &&
        (!q || p.name.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q) || p.farm.toLowerCase().includes(q))
      );
      document.getElementById("grid").innerHTML = list.map(p => {
        const qty = cart[p.id] || 0;
        return '<article class="card">' +
          '<div>' +
            '<img src="' + p.photo + '" alt="' + p.name + '" />' +
            '<span class="cat-tag">' + p.category + '</span>' +
            '<h3>' + p.name + '</h3>' +
            '<p style="font-size:12px;color:#475569;">' + p.desc + '</p>' +
            '<div class="farm"><strong>' + p.farm + '</strong><br/>Farmer: ' + p.farmer + '<br/>' + p.note + '</div>' +
          '</div>' +
          '<div class="price-row">' +
            '<div><div class="price">₹' + p.price + '</div><div style="font-size:11px;color:#64748b;">per ' + p.unit + '</div></div>' +
            (qty === 0
              ? '<button class="btn btn-primary" onclick="addQty(\\'' + p.id + '\\',1)">Add to Cart</button>'
              : '<div style="display:flex;align-items:center;gap:6px;"><button class="btn btn-outline" onclick="addQty(\\'' + p.id + '\\',-1)">-</button><strong>' + qty + '</strong><button class="btn btn-primary" onclick="addQty(\\'' + p.id + '\\',1)">+</button></div>'
            ) +
          '</div>' +
        '</article>';
      }).join("");
      const pr = calcPricing();
      document.getElementById("cart-count").textContent = pr.count;
      document.getElementById("cart-total-btn").textContent = pr.total;
    }

    function toggleCart(open) {
      document.getElementById("drawer").classList.toggle("open", open);
      if (open) renderCart();
    }

    function renderCart(receipt) {
      const body = document.getElementById("drawer-body");
      const foot = document.getElementById("drawer-foot");
      const pr = calcPricing();
      if (receipt) {
        body.innerHTML = '<div class="receipt"><h3 style="color:#1b4332;margin-bottom:6px;">Preview Order Confirmed</h3><p><strong>Order #:</strong> ' + esc(receipt.orderNumber) + '</p><p><strong>Name:</strong> ' + esc(receipt.name) + '</p><p><strong>Address:</strong> ' + esc(receipt.address) + '</p><p style="margin-top:8px;"><strong>Total:</strong> ₹' + esc(receipt.total) + '</p></div>';
        foot.innerHTML = '<button class="btn btn-primary" style="width:100%;justify-content:center;" onclick="toggleCart(false)">Done</button>';
        return;
      }
      if (pr.count === 0) {
        body.innerHTML = '<p style="text-align:center;color:#64748b;margin-top:40px;">Your cart is empty. Add items from the catalog.</p>';
        foot.innerHTML = "";
        return;
      }
      const itemsHtml = PRODUCTS.filter(p => cart[p.id] > 0).map(p =>
        '<div class="cart-item"><div><strong>' + p.name + '</strong><br/><span style="font-size:11px;color:#64748b;">' + cart[p.id] + ' × ₹' + p.price + '</span></div><strong>₹' + (p.price * cart[p.id]) + '</strong></div>'
      ).join("");
      body.innerHTML = itemsHtml +
        '<form id="gh-co" onsubmit="placePreviewOrder(event)" style="margin-top:12px;">' +
          '<label>Name<input id="co-name" required value="Ananya Sharma"/></label>' +
          '<label>Delivery Address<textarea id="co-addr" required rows="2">Flat T4-902, Sahakar Nagar, Bengaluru 560092</textarea></label>' +
        '</form>';
      foot.innerHTML =
        '<div style="font-size:12px;margin-bottom:8px;">' +
          '<div style="display:flex;justify-content:space-between;"><span>Subtotal</span><span>₹' + pr.subtotal + '</span></div>' +
          '<div style="display:flex;justify-content:space-between;"><span>Delivery</span><span>' + (pr.delivery === 0 ? 'FREE' : '₹' + pr.delivery) + '</span></div>' +
          '<div style="display:flex;justify-content:space-between;"><span>Tax (5% GST pantry)</span><span>₹' + pr.tax + '</span></div>' +
          '<div style="display:flex;justify-content:space-between;font-weight:800;font-size:15px;margin-top:4px;color:#1b4332;"><span>Total</span><span>₹' + pr.total + '</span></div>' +
        '</div>' +
        '<button type="submit" form="gh-co" class="btn btn-primary" style="width:100%;justify-content:center;">Generate Preview Receipt</button>';
    }

    function placePreviewOrder(e) {
      e.preventDefault();
      const pr = calcPricing();
      const orderNumber = "GB-PREVIEW-" + Math.floor(1000 + Math.random() * 9000);
      const receipt = {
        orderNumber,
        name: document.getElementById("co-name").value,
        address: document.getElementById("co-addr").value,
        total: pr.total,
      };
      cart = {}; saveCart(); renderProducts(); renderCart(receipt);
    }

    renderPills();
    renderProducts();
  </script>
</body>
</html>
`;

fs.writeFileSync(path.join(outDir, "index.html"), html, "utf8");
console.log("Built static GitHub Pages bundle in dist-pages/");
