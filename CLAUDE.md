# SAPUI5 Workshop Demo — Northwind OData

## Purpose

Training project for a 2-hour workshop aimed at **ABAP developers with little JavaScript knowledge**. Every concept is mapped to its ABAP equivalent in inline Italian comments throughout the source files.

The presenter uses this as the **reference project** (monitor 2) while the attendees build from scratch (monitor 1).

## How to Run

```bash
npm install
npm start
# → http://localhost:8080
```

Requires Node.js. No SAP system, no BTP destination, no backend setup needed — data comes from the public Northwind OData V2 service via a local proxy.

## Architecture

```
webapp/
├── view/
│   ├── App.view.xml          ← Root container (sap.m.App), router target anchor
│   ├── Main.view.xml         ← List Report: filter bar + products table
│   └── Detail.view.xml       ← Detail page: product info + Category + Supplier
├── controller/
│   ├── Main.controller.js    ← Filter logic, OData read call, Nuovo Prodotto dialog
│   └── Detail.controller.js  ← Route matching, element binding, nav back
├── fragment/
│   ├── ProdottoNuovo.fragment.xml    ← Create dialog (JSON model form)
│   └── ProdottoDettaglio.fragment.xml ← Legacy detail dialog (superseded by routing)
└── i18n/
    └── i18n.properties
```

## Key Concepts Demonstrated

| Concept | Where | ABAP Equivalent |
|---|---|---|
| **Declarative OData binding** | `Main.view.xml` `items="{/Products}"` | `SELECT * FROM mara` done automatically by framework |
| **Explicit OData read** | `Main.controller.js` `_caricaCategorie()` | `SELECT * FROM t-table INTO TABLE @lt_data` |
| **OData filters via code** | `Main.controller.js` `onCercaProdotti()` | `WHERE field LIKE '%x%' AND cat = y` |
| **Element binding (read-only form)** | `Detail.controller.js` `bindElement()` | `SELECT SINGLE * WHERE key = lv_key` |
| **JSON model (form input)** | `Main.controller.js` `onNuovoProdottoPress()` | Local work structure `ls_new TYPE /ns/prodotti` |
| **Explicit OData create** | `Main.controller.js` `onSalvaProdotto()` | `CALL FUNCTION 'BAPI_...'` / `INSERT INTO table` |
| **Routing (URL navigation)** | `manifest.json` routing section + both controllers | `CALL TRANSACTION` / `LEAVE TO SCREEN` with key param |
| **Fragment (reusable dialog)** | `ProdottoNuovo.fragment.xml` | `INCLUDE SCREEN` / popup module pool |
| **Error handling** | `onSalvaProdotto()` error callback | `IF sy-subrc <> 0` |

## Routing

```
#/                  → Main.view.xml  (list of products)
#/Products(7)       → Detail.view.xml (detail of product ID 7)
```

`manifest.json` defines routes and targets. `Component.js` calls `this.getRouter().initialize()`. The `App.view.xml` holds `<App id="app"/>` which is the `controlId` the router uses to inject pages.

## OData Proxy

Northwind is proxied locally to avoid CORS issues:

```
Browser → /northwind/Products  →  proxy  →  services.odata.org/V2/Northwind/Northwind.svc/Products
```

Two custom middlewares in `ui5.yaml`:
1. `strip-conditional-headers` (local, in `lib/`) — removes `If-Match`/`If-None-Match` headers that Northwind rejects on collection requests
2. `ui5-middleware-simpleproxy` — forwards `/northwind/*` to Northwind

The `mountPath: /northwind` must be at the **middleware level** in `ui5.yaml` (handled by `@ui5/server`), NOT inside `configuration` (where `ui5-middleware-simpleproxy` ignores it).

## Known Limitations

- **Northwind is read-only**: `oModel.create()` in `onSalvaProdotto()` will fail with HTTP 405. This is intentional — it demonstrates both the OData create pattern and error handling. In a real SAP Gateway / CAP backend it would work.
- `ProdottoDettaglio.fragment.xml` is kept for reference but is no longer used (superseded by `Detail.view.xml` with routing).

## Workshop Agenda (suggested 2 hours)

| Time | Topic | Key File |
|---|---|---|
| 0:00 | SAPUI5 project structure, index.html bootstrap, manifest.json | `index.html`, `manifest.json` |
| 0:20 | Component.js, rootView, OData model declaration | `Component.js`, `manifest.json` |
| 0:35 | First view: Page, Panel, SimpleForm — defining a screen | `Main.view.xml` |
| 0:50 | Controller: onInit, explicit OData read (categories dropdown) | `Main.controller.js` |
| 1:05 | Declarative OData binding: Table `items="{/Products}"` | `Main.view.xml` |
| 1:15 | Filters: OData Filter objects, `oBinding.filter()` | `Main.controller.js` |
| 1:25 | Routing: manifest routes, navTo(), patternMatched | `manifest.json`, `Detail.controller.js` |
| 1:40 | Detail view: element binding, `$expand`, navigation property | `Detail.view.xml`, `Detail.controller.js` |
| 1:50 | Form + dialog: JSON model, Fragment, OData create with error handling | `ProdottoNuovo.fragment.xml`, `Main.controller.js` |
| 2:00 | Q&A |  |
