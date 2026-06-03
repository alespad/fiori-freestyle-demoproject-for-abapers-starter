// Middleware locale: rimuove gli header condizionali HTTP (If-Match, If-None-Match)
// che il browser o OpenUI5 aggiunge alle richieste.
//
// Il servizio Northwind (services.odata.org) rifiuta questi header sulle collection
// OData (es. /Categories, /Products) con errore HTTP 412.

module.exports = function ({ resources, options, middlewareUtil }) {
  return function stripConditionalHeaders(req, res, next) {
    delete req.headers["if-match"];
    delete req.headers["if-none-match"];
    next();
  };
};
