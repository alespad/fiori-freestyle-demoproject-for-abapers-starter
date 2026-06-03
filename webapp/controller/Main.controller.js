/**
 * Main.controller.js - Controller della vista principale
 *
 * In ABAP: è l'equivalente del PROGRAM o della CLASS che gestisce
 * gli eventi dello schermo (PBO, PAI, USER-COMMAND).
 *
 * Il pattern MVC (Model-View-Controller) separa:
 *   - Model:      i dati (OData, JSON)
 *   - View:       la struttura visiva (XML)
 *   - Controller: la logica di business (questo file)
 *
 * sap.ui.define() carica le dipendenze in modo asincrono (AMD pattern).
 * I moduli elencati nell'array vengono passati come parametri alla funzione.
 * In ABAP: come TYPE-POOLS o CLASS-DEFINITION con gli USE-ADDITIONS.
 */
sap.ui.define([
  "sap/ui/core/mvc/Controller",   // Classe base per tutti i controller
  "sap/ui/model/json/JSONModel",  // Modello dati locale (array/oggetti JS) - non OData
  "sap/ui/model/Filter",          // Filtro per le query OData
  "sap/ui/model/FilterOperator",  // Operatori di filtro (EQ, Contains, GE, LE...)
  "sap/ui/core/Fragment",         // Caricamento di fragment XML (usato per dialog Nuovo Prodotto)
  "sap/m/MessageBox",             // Dialog di messaggio (errore, conferma, info)
  "sap/m/MessageToast"            // Notifica breve a scomparsa (toast)
], function (Controller, JSONModel, Filter, FilterOperator, Fragment, MessageBox, MessageToast) {
  "use strict";

  /**
   * Controller.extend() crea la classe controller estendendo la classe base.
   * In ABAP: CLASS lcl_controller DEFINITION INHERITING FROM cl_gui_custom_container.
   */
  return Controller.extend("northwind.demo.controller.Main", {

    // ================================================================
    // CICLO DI VITA DEL CONTROLLER (LIFECYCLE HOOKS)
    // ================================================================
    // In ABAP: corrisponde ai moduli del MODULE POOL
    //   onInit    ≈ INITIALIZATION / primo PBO
    //   onExit    ≈ AT SELECTION-SCREEN ON EXIT-COMMAND / distruttore
    //   onAfterRendering ≈ PBO dopo rendering completo
    // ================================================================

    /**
     * onInit - Chiamato UNA SOLA VOLTA quando la vista viene creata.
     * Qui si inizializzano i modelli e si fanno le prime chiamate ai servizi.
     * In ABAP: START-OF-SELECTION o il primo PBO.
     */
    onInit: function () {
      // Creo il modello JSON per le categorie della dropdown (modello LOCALE, non OData).
      // JSONModel = struttura dati in memoria, come una internal table ABAP dichiarata con
      //             DATA: lt_categorie TYPE TABLE OF ty_categoria.
      var oCategorieModel = new JSONModel({
        items: [{ key: "", text: "-- Tutte le categorie --" }]
      });
      // Associo il modello alla vista con il nome "categorie".
      // I controlli nella view che usano {categorie>...} leggono da questo modello.
      this.getView().setModel(oCategorieModel, "categorie");

      // Chiamo il metodo privato per caricare le categorie dal servizio OData.
      // (prefisso _ = convenzione per metodi privati, come in ABAP i metodi PRIVATE SECTION)
      this._caricaCategorie();
    },

    // ================================================================
    // METODI PRIVATI (HELPER)
    // ================================================================

    /**
     * _caricaCategorie - Carica le categorie tramite chiamata OData ESPLICITA.
     *
     * Questo è un esempio di chiamata OData "imperativa" (via codice),
     * contrapposta al binding "dichiarativo" (via XML nella view).
     *
     * In ABAP:
     *   SELECT categoryid categoryname FROM /NWS/CATEGORIES INTO TABLE @lt_cat.
     *   LOOP AT lt_cat INTO DATA(ls_cat).
     *     ... popola la dropdown ...
     *   ENDLOOP.
     */
    _caricaCategorie: function () {
      var oCategorieModel = this.getView().getModel("categorie");

      // PERCHÉ getOwnerComponent().getModel() e NON getView().getModel():
      // onInit() viene chiamato mentre il Router sta ancora costruendo la vista.
      // In quel momento i modelli del Component NON sono ancora stati propagati
      // alla View (la propagazione avviene durante il rendering, dopo onInit).
      // getOwnerComponent() accede direttamente al Component che ha già i modelli.
      // In ABAP: è come accedere a una variabile GLOBAL del programma invece
      //          di una locale dello schermo che non è ancora stata inizializzata.
      var oODataModel = this.getOwnerComponent().getModel();

      // .read() esegue una richiesta HTTP GET /northwind/Categories
      // In ABAP: è come una SELECT o una CALL FUNCTION RFC con tabella di output
      oODataModel.read("/Categories", {

        // urlParameters: parametri aggiuntivi della query OData
        urlParameters: {
          "$orderby": "CategoryName" // ordina per nome
        },

        // success = callback eseguita quando la chiamata va a buon fine
        // (come la gestione di SUBRC = 0 in ABAP)
        // oData.results contiene l'array dei risultati (come una internal table)
        success: function (oData) {
          var aItems = [{ key: "", text: "-- Tutte le categorie --" }];

          // Itera sui risultati (come LOOP AT lt_categorie INTO DATA(ls_cat))
          oData.results.forEach(function (oCategoria) {
            aItems.push({
              key: String(oCategoria.CategoryID),
              text: oCategoria.CategoryName
            });
          });

          // Aggiorna il modello locale: tutti i controlli legati a {categorie>/items}
          // si aggiornano automaticamente (reactive binding)
          oCategorieModel.setProperty("/items", aItems);
        }.bind(this), // .bind(this) = mantiene il riferimento al controller (come ME-> in ABAP OO)

        // error = callback eseguita in caso di errore
        // (come la gestione di SUBRC <> 0 o eccezioni ABAP)
        error: function () {
          MessageBox.error("Errore nel caricamento delle categorie dal servizio Northwind.");
        }
      });
    },

    // ================================================================
    // GESTORI EVENTI - RICERCA E FILTRI
    // ================================================================
    // In ABAP: moduli PAI (Process After Input) che gestiscono i comandi utente
    // come WHEN 'CERCA' o AT SELECTION-SCREEN.
    // ================================================================

    /**
     * onCercaProdotti - Ricerca prodotti con filtri.
     * Chiamato dal pulsante "Cerca" e dal tasto Invio nel campo Nome.
     *
     * Dimostra il filtraggio del binding dichiarativo via codice:
     * UI5 genera automaticamente la URL OData con i parametri $filter.
     *
     * In ABAP:
     *   SELECT * FROM PRODUCTS
     *     WHERE PRODUCTNAME LIKE '%nome%'
     *     AND CATEGORYID = lv_cat
     *     INTO TABLE @lt_prodotti.
     */
    onCercaProdotti: function () {
      var sNome = this.getView().byId("filterNome").getValue().trim();
      var sCategoria = this.getView().byId("filterCategoria").getSelectedKey();

      // Costruisco l'array di filtri OData.
      // In ABAP: come costruire una stringa WHERE dinamica con condizioni AND.
      var aFiltri = [];

      if (sNome) {
        // FilterOperator.Contains = LIKE '%valore%' in SQL
        // Genera: $filter=substringof('nome',ProductName)
        aFiltri.push(new Filter("ProductName", FilterOperator.Contains, sNome));
      }

      if (sCategoria) {
        // FilterOperator.EQ = = (uguale) in SQL
        // Genera: $filter=CategoryID eq 1
        aFiltri.push(new Filter("CategoryID", FilterOperator.EQ, parseInt(sCategoria)));
      }

      // Recupero l'oggetto di binding della tabella e applico i filtri.
      // SAPUI5 esegue automaticamente una nuova richiesta HTTP con $filter=...
      // Non devo riscrivere il SELECT: è il framework che aggiorna tutto!
      var oTable = this.getView().byId("tableProdotti");
      var oBinding = oTable.getBinding("items");
      oBinding.filter(aFiltri);
    },

    /**
     * onResetFiltri - Resetta tutti i filtri e mostra tutti i prodotti.
     * In ABAP: CLEAR lv_filtro. e ri-esecuzione della SELECT senza WHERE.
     */
    onResetFiltri: function () {
      this.getView().byId("filterNome").setValue("");
      this.getView().byId("filterCategoria").setSelectedKey("");

      // Rimuove tutti i filtri dal binding (array vuoto = nessun filtro)
      this.getView().byId("tableProdotti").getBinding("items").filter([]);
    },

    /**
     * onAggiornamentoTabella - Evento chiamato quando la tabella termina il caricamento.
     * Aggiorna il contatore di righe nella toolbar.
     * In ABAP: equivalente al refresh dell'ALV con SET_TABLE_FOR_FIRST_DISPLAY.
     */
    onAggiornamentoTabella: function (oEvent) {
      var iTotale = oEvent.getParameter("total") || 0;
      var iCaricati = oEvent.getParameter("actual") || 0;
      var oContatore = this.getView().byId("conteggioRighe");

      if (iTotale > iCaricati) {
        oContatore.setText("Mostrati " + iCaricati + " di " + iTotale + " prodotti");
      } else {
        oContatore.setText(iTotale + " prodotti trovati");
      }
    },

    // ================================================================
    // GESTORI EVENTI - NAVIGAZIONE AL DETTAGLIO PRODOTTO (ROUTING)
    // ================================================================

    /**
     * onDettaglioProdotto - Naviga alla vista Detail passando il ProductID nella URL.
     * Chiamato al click su una riga della tabella.
     *
     * *** ROUTING vs DIALOG ***
     * In precedenza il dettaglio era un dialog (fragment). Con il routing:
     * - La URL cambia: #/Products(7)  → bookmark possibile, tasto Back funziona
     * - Il browser gestisce la cronologia di navigazione
     * - Ogni vista ha il suo controller dedicato (separazione responsabilità)
     *
     * In ABAP: è come passare da un POPUP_TO_DISPLAY a una vera
     * CALL TRANSACTION con parametri (USING lt_bdcdata).
     */
    onDettaglioProdotto: function (oEvent) {
      var oRiga = oEvent.getSource();

      // getBindingContext().getProperty("ProductID") = legge il campo ProductID
      // dal record OData corrente della riga cliccata.
      // In ABAP: è come leggere la chiave dalla riga ALV selezionata
      //          (READ LINE lv_tabix OF lt_prodotti ASSIGNING FIELD-SYMBOL(<ls_p>)).
      var sProductId = oRiga.getBindingContext().getProperty("ProductID");

      // navTo("detail", { productId: 7 }):
      //   - cambia la URL del browser in #/Products(7)
      //   - il Router carica Detail.view.xml e chiama _onRouteMatched nel Detail controller
      //
      // In ABAP: CALL TRANSACTION 'MM03' USING lt_bdcdata (passa la chiave allo schermo)
      //          oppure LEAVE TO SCREEN 200 con SY-UCOMM = 'SHOW' e matnr nel memory
      this.getOwnerComponent().getRouter().navTo("detail", {
        productId: sProductId
      });
    },

    // ================================================================
    // GESTORI EVENTI - NUOVO PRODOTTO (FORM DI INSERIMENTO)
    // ================================================================

    /**
     * onNuovoProdottoPress - Apre il dialog per creare un nuovo prodotto.
     *
     * Dimostra l'uso di un modello JSON locale per i form di input,
     * contrapposto al modello OData usato per la tabella.
     *
     * In ABAP: come aprire una schermata di inserimento (es. MM01)
     * con una struttura locale inizializzata a spazi/zeri.
     */
    onNuovoProdottoPress: function () {
      // Inizializzo un nuovo modello JSON LOCALE per il form.
      // Questo non è il modello OData: è solo un contenitore in memoria per i valori
      // che l'utente sta inserendo, prima di inviarli al server.
      // In ABAP: DATA ls_nuovo_prodotto TYPE /nws/products. CLEAR ls_nuovo_prodotto.
      var oFormModel = new JSONModel({
        ProductName: "",
        QuantityPerUnit: "",
        UnitPrice: "",
        UnitsInStock: "",
        CategoryID: ""
      });

      // Associo il modello alla vista con nome "formModel".
      // I campi nel dialog si legano con {formModel>/ProductName} etc.
      this.getView().setModel(oFormModel, "formModel");

      if (!this._oDialogNuovo) {
        Fragment.load({
          id: this.getView().getId(),
          name: "northwind.demo.fragment.ProdottoNuovo",
          controller: this
        }).then(function (oDialog) {
          this._oDialogNuovo = oDialog;
          this.getView().addDependent(oDialog);
          oDialog.open();
        }.bind(this));
      } else {
        // Se il dialog esiste già, resetta i valori del form prima di riaprirlo
        this.getView().getModel("formModel").setData({
          ProductName: "",
          QuantityPerUnit: "",
          UnitPrice: "",
          UnitsInStock: "",
          CategoryID: ""
        });
        this._oDialogNuovo.open();
      }
    },

    /**
     * onSalvaProdotto - Valida i dati e invia la chiamata OData di creazione.
     *
     * *** PUNTO CHIAVE DEL WORKSHOP ***
     * Dimostra la chiamata OData ESPLICITA in SCRITTURA (HTTP POST).
     *
     * Nota: Northwind è un servizio di sola lettura, quindi la chiamata
     * restituirà un errore 405 (Method Not Allowed). Questo è voluto per
     * mostrare sia come si fa la chiamata SIA come si gestisce l'errore.
     * In un sistema SAP reale (SEGW / CAP), la chiamata funzionerebbe.
     */
    onSalvaProdotto: function () {
      // Leggo i dati dal modello JSON locale del form
      var oFormModel = this.getView().getModel("formModel");
      var oDati = oFormModel.getData();

      // ---- VALIDAZIONE ----
      // In ABAP: IF ls_dati-nome IS INITIAL. MESSAGE 'Obbligatorio' TYPE 'E'. ENDIF.
      if (!oDati.ProductName || oDati.ProductName.trim() === "") {
        MessageBox.warning("Il nome del prodotto è obbligatorio.", {
          title: "Dati incompleti"
        });
        return; // Interrompe l'esecuzione (come RETURN in ABAP)
      }

      // ---- PREPARAZIONE DATI ----
      // Costruisco la struttura da inviare all'OData.
      // In ABAP: popolo la struttura ls_nuovo_prodotto campo per campo.
      var oNuovoProdotto = {
        ProductName: oDati.ProductName.trim(),
        QuantityPerUnit: oDati.QuantityPerUnit || "",
        UnitPrice: oDati.UnitPrice ? oDati.UnitPrice.toString() : "0",
        UnitsInStock: oDati.UnitsInStock ? oDati.UnitsInStock.toString() : "0",
        Discontinued: false
      };

      // Aggiungo CategoryID solo se è stato selezionato (i tipi OData sono rigorosi)
      if (oDati.CategoryID) {
        oNuovoProdotto.CategoryID = parseInt(oDati.CategoryID);
      }

      // ================================================================
      // CHIAMATA ODATA ESPLICITA - CREATE (HTTP POST)
      // ================================================================
      // In ABAP: CALL FUNCTION 'BAPI_MATERIAL_SAVEDATA' ... o
      //          INSERT INTO /NWS/PRODUCTS VALUES @ls_nuovo_prodotto.
      //
      // oModel.create(sEntitySet, oData, mParameters)
      //   - sEntitySet: "/Products" = il nome dell'EntitySet nel servizio OData
      //   - oData:      l'oggetto con i dati del nuovo record
      //   - success:    callback in caso di successo (come SY-SUBRC = 0)
      //   - error:      callback in caso di errore (come SY-SUBRC <> 0)
      //
      // UI5 genera automaticamente:
      //   POST /northwind/Products HTTP/1.1
      //   Content-Type: application/json
      //   Body: { "ProductName": "...", "UnitPrice": "...", ... }
      // ================================================================
      var oODataModel = this.getOwnerComponent().getModel();

      // Imposta la vista in stato "occupato" durante il salvataggio
      this.getView().setBusy(true);

      oODataModel.create("/Products", oNuovoProdotto, {

        success: function (oNuovoRecord) {
          // Il server ha risposto con il record creato (con ID generato automaticamente)
          this.getView().setBusy(false);
          MessageToast.show("Prodotto '" + oNuovoRecord.ProductName + "' creato! (ID: " + oNuovoRecord.ProductID + ")");

          if (this._oDialogNuovo) {
            this._oDialogNuovo.close();
          }

          // Aggiorna la tabella: il refresh rilegge i dati dal servizio OData
          // In ABAP: come CALL METHOD alv->refresh().
          this.getView().byId("tableProdotti").getBinding("items").refresh();
        }.bind(this),

        error: function (oErrore) {
          // *** NOTA PER IL WORKSHOP ***
          // Northwind è in SOLA LETTURA: questo errore è atteso nella demo.
          // In un sistema SAP reale con SAP Gateway o CAP, il create funzionerebbe.
          //
          // L'errore contiene:
          //   oErrore.statusCode   = codice HTTP (405 = Method Not Allowed)
          //   oErrore.message      = messaggio di errore
          //   oErrore.responseText = risposta completa del server
          this.getView().setBusy(false);

          var sMessaggioDemo =
            "[ NOTA DEMO ]\n\n" +
            "Il servizio Northwind pubblico è in SOLA LETTURA.\n\n" +
            "In un sistema SAP reale (es. SAP Gateway / CAP), questa chiamata\n" +
            "creerebbe il prodotto nel database.\n\n" +
            "Il codice della chiamata è comunque corretto:\n" +
            "  oModel.create('/Products', { ProductName, UnitPrice, ... },\n" +
            "    { success: fn, error: fn }\n" +
            "  );\n\n" +
            "Errore ricevuto: HTTP " + (oErrore.statusCode || "?");

          MessageBox.information(sMessaggioDemo, {
            title: "Demo Mode - Scrittura non supportata da Northwind"
          });
        }.bind(this)
      });
    },

    /**
     * onAnnullaNuovoProdotto - Chiude il dialog senza salvare.
     * In ABAP: AT EXIT-COMMAND / F12 sulla schermata di inserimento.
     */
    onAnnullaNuovoProdotto: function () {
      if (this._oDialogNuovo) {
        this._oDialogNuovo.close();
      }
    }

  }); // fine Controller.extend()

}); // fine sap.ui.define()
