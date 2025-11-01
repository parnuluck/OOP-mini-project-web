<!doctype html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>OOP Demo Website (Single File)</title>
  <style>
    body{font-family:system-ui,-apple-system,Segoe UI,Roboto,'Noto Sans',sans-serif;margin:0;padding:16px;background:#f5f7fb}
    .app{max-width:900px;margin:24px auto;background:white;padding:20px;border-radius:12px;box-shadow:0 6px 18px rgba(20,30,60,.08)}
    header{display:flex;justify-content:space-between;align-items:center}
    .products{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;margin-top:16px}
    .card{padding:12px;border-radius:8px;border:1px solid #eef2f7}
    .cart{margin-top:16px}
    button{cursor:pointer;padding:8px 10px;border-radius:6px;border:0}
  </style>
</head>
<body>
  <div class="app">
    <header>
      <h1>OOP Demo Store</h1>
      <div>
        <span id="userName">Guest</span>
        <button id="btnLogin">Login</button>
        <button id="btnLogout" style="display:none">Logout</button>
      </div>
    </header>

    <main>
      <section class="products" id="products"></section>

      <section class="cart" id="cart">
        <h3>Cart</h3>
        <div id="cartList">(empty)</div>
        <div id="cartTotal"></div>
        <button id="checkoutBtn">Checkout</button>
      </section>
    </main>
  </div>

  <script>
    /*
      Single-file OOP demo (pure frontend) showing:
      - Encapsulation (private fields/methods)
      - Abstraction (classes exposing minimal API)
      - Inheritance (BaseModel -> Product/User)
      - Polymorphism (PaymentStrategy implementations)
      - Separation of concerns (Models, Controllers, Views)
    */

    // ===== Models =====
    class BaseModel {
      constructor(attrs = {}) {
        this._attributes = {...attrs}; // protected-ish
      }
      get(attr) { return this._attributes[attr]; }
      set(attr, val) { this._attributes[attr] = val; }
      toJSON() { return {...this._attributes}; }
    }

    // Inheritance: Product extends BaseModel
    class Product extends BaseModel {
      constructor(id, name, price){
        super({id, name, price});
      }
      // Abstraction: friendly API
      getPrice(){ return this.get('price'); }
      getName(){ return this.get('name'); }
    }

    // Inheritance: User extends BaseModel
    class User extends BaseModel {
      // Encapsulation: private field
      #loggedIn = false;
      constructor(id, name){
        super({id, name});
      }
      login(){ this.#loggedIn = true; }
      logout(){ this.#loggedIn = false; }
      isLoggedIn(){ return this.#loggedIn; }
    }

    // ===== Simple In-Memory Database (abstraction) =====
    class MockDB {
      constructor(){
        this.products = [];
      }
      addProduct(prod){ this.products.push(prod); }
      listProducts(){ return this.products.map(p => p.toJSON()); }
      findProductById(id){ return this.products.find(p => p.get('id') === id) || null; }
    }

    // ===== Cart (encapsulation + SRP) =====
    class Cart {
      #items = new Map(); // key: productId, value: {product,qty}
      add(product, qty=1){
        const id = product.get('id');
        const existing = this.#items.get(id);
        if(existing) existing.qty += qty; else this.#items.set(id,{product,qty});
      }
      remove(productId){ this.#items.delete(productId); }
      clear(){ this.#items = new Map(); }
      getItems(){ return Array.from(this.#items.values()).map(i => ({...i, price:i.product.getPrice()})); }
      getTotal(){ return this.getItems().reduce((s,i)=>s + i.price*i.qty,0); }
    }

    // ===== Payment Strategies (polymorphism) =====
    class PaymentStrategy {
      pay(amount){ throw new Error('Not implemented'); }
    }
    class CreditCardPayment extends PaymentStrategy {
      constructor(cardNumber){ super(); this.cardNumber = cardNumber; }
      pay(amount){
        // pretend processing
        return {success:true, provider:'CreditCard', amount, masked:'****' + this.cardNumber.slice(-4)};
      }
    }
    class PaypalPayment extends PaymentStrategy {
      constructor(email){ super(); this.email = email; }
      pay(amount){ return {success:true, provider:'PayPal', amount, account:this.email}; }
    }

    // ===== Controllers =====
    class StoreController {
      constructor(db, cart, view){
        this.db = db; this.cart = cart; this.view = view;
        // Dependency injection (helps testability + decoupling)
      }
      listProducts(){ return this.db.listProducts(); }
      addToCart(productId, qty=1){
        const p = this.db.findProductById(productId);
        if(!p) throw new Error('Product not found');
        this.cart.add(p, qty);
        this.view.renderCart(this.cart.getItems(), this.cart.getTotal());
      }
      checkout(strategy){
        const amount = this.cart.getTotal();
        if(amount <= 0) return {success:false, message:'Cart empty'};
        const receipt = strategy.pay(amount);
        if(receipt.success){ this.cart.clear(); this.view.renderCart(this.cart.getItems(), this.cart.getTotal()); }
        return receipt;
      }
    }

    // ===== Views (DOM handling separated from logic) =====
    class StoreView {
      constructor(){
        this.productsEl = document.getElementById('products');
        this.cartList = document.getElementById('cartList');
        this.cartTotal = document.getElementById('cartTotal');
        this.userName = document.getElementById('userName');
      }
      renderProducts(products, onAdd){
        this.productsEl.innerHTML = '';
        products.forEach(p => {
          const card = document.createElement('div'); card.className='card';
          card.innerHTML = `<strong>${p.name}</strong><div>฿${p.price.toFixed(2)}</div>`;
          const btn = document.createElement('button'); btn.textContent='Add';
          btn.onclick = ()=> onAdd(p.id);
          card.appendChild(btn);
          this.productsEl.appendChild(card);
        });
      }
      renderCart(items, total){
        if(items.length===0) this.cartList.textContent='(empty)';
        else{
          this.cartList.innerHTML = items.map(i=>`<div>${i.product.getName()} x ${i.qty} = ฿${(i.price*i.qty).toFixed(2)}</div>`).join('');
        }
        this.cartTotal.textContent = items.length ? 'Total: ฿' + total.toFixed(2) : '';
      }
      setUserName(name, loggedIn){ this.userName.textContent = name; }
    }

    // ===== Bootstrapping / Composition Root =====
    const db = new MockDB();
    // create some products
    db.addProduct(new Product(1,'T-Shirt',399));
    db.addProduct(new Product(2,'Cap',199));
    db.addProduct(new Product(3,'Sticker Pack',59));

    const cart = new Cart();
    const view = new StoreView();

    const controller = new StoreController(db, cart, view);

    // initial render
    view.renderProducts(controller.listProducts(), (id)=> controller.addToCart(id));
    view.renderCart(cart.getItems(), cart.getTotal());

    // ===== Simple Auth flow demo (uses User model) =====
    const user = new User(1,'Parnuluck');
    document.getElementById('btnLogin').addEventListener('click', ()=>{
      user.login();
      view.setUserName(user.get('name'), true);
      document.getElementById('btnLogin').style.display='none';
      document.getElementById('btnLogout').style.display='inline-block';
    });
    document.getElementById('btnLogout').addEventListener('click', ()=>{
      user.logout();
      view.setUserName('Guest', false);
      document.getElementById('btnLogin').style.display='inline-block';
      document.getElementById('btnLogout').style.display='none';
    });

    // Checkout button triggers polymorphic payment
    document.getElementById('checkoutBtn').addEventListener('click', ()=>{
      // choose strategy depending on "user choice" (hard-coded here)
      const payment = new CreditCardPayment('4242424242424242');
      const receipt = controller.checkout(payment);
      alert('Receipt: ' + JSON.stringify(receipt));
    });

    // Expose to console for demonstration
    window._demo = {db, cart, controller, view, Product, User};
  </script>
</body>
</html>
