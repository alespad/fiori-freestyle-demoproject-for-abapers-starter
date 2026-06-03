/**
 * Detail.controller.js - Controller della vista di dettaglio prodotto
 *
 * Questo controller gestisce:
 * 1. La sottoscrizione all'evento "patternMatched" della route "detail"
 * 2. L'Element Binding della vista al prodotto selezionato (via OData)
 * 3. La navigazione "indietro" alla lista
 *
 * In ABAP: equivalente del modulo PBO/PAI della schermata di visualizzazione
 * di un record (come la transazione MM03 o VA03).
 * Il "routing" è come il meccanismo LEAVE TO SCREEN / CALL TRANSACTION
 * che passa la chiave primaria alla schermata di destinazione.
 */
sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/m/MessageBox"
], function (Controller, MessageBox) {
  "use strict";

  return Controller.extend("northwind.demo.controller.Detail", {

    /**
     * onInit - Inizializzazione del controller.
     * Si registra sull'evento "patternMatched" della route "detail".
     *
     * In ABAP: come registrare un handler per un evento ABAP OO
     * (SET HANDLER lv_handler->on_route_matched FOR lo_router).
     *
     * L'evento si scatena ogni volta che la URL corrisponde al pattern
     * "Products({productId})" configurato in manifest.json.
     */
    onInit: function () {
      // this.getOwnerComponent() = ottiene il Component radice dell'app
      // getRouter()              = il router configurato in manifest.json
      // getRoute("detail")       = la route specifica per questo controller
      // attachPatternMatched     = listener che scatta quando si naviga qui
      this.getOwnerComponent()
        .getRouter()
        .getRoute("detail")
        .attachPatternMatched(this._onRouteMatched, this);
    },

    /**
     * _onRouteMatched - Chiamato dal Router ogni volta che si naviga alla route "detail".
     * Riceve i parametri dalla URL e lega la vista al prodotto corrispondente.
     *
     * @param {sap.ui.base.Event} oEvent - Evento del Router con i parametri della URL
     *
     * Esempio: se la URL è #/Products(7), productId = "7"
     * In ABAP: come ricevere i parametri in INITIALIZATION dopo un
     *          SUBMIT PROGRAM WITH SELECTION-TABLE o un CALL TRANSACTION
     *          USING lt_bdcdata.
     */
    _onRouteMatched: function (oEvent) {
      // Recupero i parametri dalla URL
      // mArguments corrisponde ai segnaposto definiti nel pattern della route
      // Per la route "Products({productId})", arguments = { productId: "7" }
      var mArguments = oEvent.getParameter("arguments");
      var sProductId = mArguments.productId;

      // ================================================================
      // ELEMENT BINDING: lega l'intera vista a un singolo record OData
      // ================================================================
      // Genera automaticamente la richiesta:
      //   GET /northwind/Products(7)?$expand=Category,Supplier
      //
      // In ABAP:
      //   SELECT SINGLE * FROM PRODUCTS WHERE PRODUCTID = @lv_id
      //   JOIN CATEGORIES ON ...
      //   JOIN SUPPLIERS ON ...
      //   INTO @DATA(ls_prodotto).
      //
      // Tutti i controlli nella vista che usano {ProductName}, {UnitPrice},
      // {Category/CategoryName} etc. si aggiornano automaticamente.
      // ================================================================
      this.getView().bindElement({
        path: "/Products(" + sProductId + ")",
        parameters: {
          // expand: carica in una sola richiesta anche le entità correlate
          // (come un JOIN in SQL / FOR ALL ENTRIES in ABAP)
          expand: "Category,Supplier"
        },
        events: {
          // dataRequested: scatta quando parte la richiesta HTTP
          // (come WAIT in ABAP durante una chiamata RFC/BAPI)
          dataRequested: function () {
            this.getView().setBusy(true);
          }.bind(this),

          // dataReceived: scatta quando arriva la risposta HTTP
          // (come il momento dopo CALL FUNCTION RFC DESTINATION ...)
          dataReceived: function (oData) {
            this.getView().setBusy(false);
            // Se non ci sono dati, il prodotto non esiste
            if (!oData.getParameter("data")) {
              MessageBox.error(
                "Prodotto non trovato (ID: " + sProductId + ")",
                { title: "Errore" }
              );
            }
          }.bind(this)
        }
      });
    },

    /**
     * onNavBack - Naviga alla lista prodotti (route "main").
     * Chiamato dal pulsante "Indietro" nell'header della Page.
     *
     * In ABAP: LEAVE TO SCREEN 0  o  BACK (F3)
     * Il Router cambia la URL da #/Products(7) a #
     * e il browser può usare il tasto Back per tornare.
     */
    onNavBack: function () {
      // navTo("main"): naviga alla route con pattern "" (radice)
      // In ABAP: LEAVE TO SCREEN 0 o SET SCREEN 0 / LEAVE SCREEN
      this.getOwnerComponent().getRouter().navTo("main");
    }

  });
});
