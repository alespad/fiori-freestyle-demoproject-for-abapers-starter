/**
 * Component.js - Componente radice dell'applicazione
 *
 * In ABAP: è l'equivalente del programma INCLUDE di tipo MODULE POOL.
 * Il Component è il contenitore principale che aggrega viste, controller e modelli.
 * SAPUI5 lo carica una sola volta e lo mantiene attivo per tutto il ciclo di vita dell'app.
 *
 * sap.ui.define = meccanismo di modularità AMD (come i FUNCTION MODULES in ABAP:
 * dichiari le dipendenze, il sistema le carica e te le passa come parametri).
 */
sap.ui.define([
  "sap/ui/core/UIComponent",
  "sap/ui/Device"
], function (UIComponent, Device) {
  "use strict";

  /**
   * UIComponent.extend crea una nuova "classe" che estende UIComponent.
   * In ABAP: come una CLASS che eredita da CL_GUI_OBJECT o simile.
   * Il nome deve corrispondere al namespace nel manifest.json (sap.app.id).
   */
  return UIComponent.extend("northwind.demo.Component", {

    metadata: {
      manifest: "json" // legge la configurazione da manifest.json (routing, modelli, rootView...)
    },

    /**
     * init() - Metodo di inizializzazione del componente.
     * Viene chiamato UNA SOLA VOLTA all'avvio dell'applicazione.
     * In ABAP: corrisponde al CLASS_CONSTRUCTOR o all'evento INITIALIZATION del report.
     */
    init: function () {
      // Chiama SEMPRE il metodo init del padre (obbligatorio).
      // Questo carica il manifest.json e inizializza i modelli OData.
      // In ABAP: CALL METHOD super->constructor( ).
      UIComponent.prototype.init.apply(this, arguments);

      // Inizializza il Router definito in manifest.json > sap.ui5 > routing.
      // Il Router legge la URL del browser (#/Products/5) e carica la vista corretta.
      //
      // In ABAP: è come il sistema di CALL TRANSACTION / LEAVE TO SCREEN
      // che gestisce la navigazione tra le dynnpro, ma guidato dalla URL del browser
      // invece che dal codice ABAP.
      //
      // Senza initialize(), il Router non si attiva e la navigazione non funziona.
      this.getRouter().initialize();
    }
  });
});
