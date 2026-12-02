// ============================================================================
// FINANZAS PRO — BACKEND
// Versión: 5.7.2 V242 - Hotfix Auditoría (18-11-2026)
// ============================================================================

var SPREADSHEET_ID = "1hUosJCAw9Xtg1pR5zku5TDpIiiji0cM6TDr-COE-Rqc";

function obtenerSpreadsheet() {
  try {
    var active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
  } catch (e) {}
  if (SPREADSHEET_ID && SPREADSHEET_ID !== "") {
    try {
      return SpreadsheetApp.openById(SPREADSHEET_ID);
    } catch (e) {
      throw new Error("No se pudo abrir el Spreadsheet: " + e.toString());
    }
  }
  throw new Error("Spreadsheet no configurado.");
}

function responderJSON(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto))
    .setMimeType(ContentService.MimeType.JSON);
}

function limpiarNumero(valor) {
  if (typeof valor === "number") return valor;
  if (!valor) return 0.0;
  var str = valor.toString().trim();
  var lastComma = str.lastIndexOf(",");
  var lastDot = str.lastIndexOf(".");
  if (lastComma > lastDot) {
    str = str.replace(/\./g, "").replace(",", ".");
  } else if (lastDot > lastComma) {
    str = str.replace(/,/g, "");
  }
  return parseFloat(str) || 0.0;
}

function extraerDatosPeticion(e) {
  var action = "";
  var payload = {};
  try {
    if (e && e.postData && e.postData.contents) {
      try {
        var body = JSON.parse(e.postData.contents);
        action = body.action || "";
        payload = body.payload !== undefined ? body.payload : body;
      } catch (errBody) {}
    }
    if (e && e.parameter) {
      action = action || e.parameter.action || "";
      if (e.parameter.payload) {
        try { payload = JSON.parse(e.parameter.payload); } catch(err) { payload = e.parameter.payload; }
      } else if (Object.keys(payload).length === 0) {
        for (var k in e.parameter) { if (k !== "action") payload[k] = e.parameter[k]; }
      }
    }
    if (typeof payload === 'string') {
       try { payload = JSON.parse(payload); } catch(ex){}
    }
  } catch (err) {}
  return { action: action, payload: payload };
}

function doGet(e) {
  try {
    var req = extraerDatosPeticion(e);
    if (req.action !== "") return manejarPeticionApi(req.action, req.payload);
    return responderJSON({ status: "OK", mensaje: "Servidor Activo (GET)" });
  } catch (err) {
    return responderJSON({ status: "ERROR", mensaje: "Excepción GET: " + err.toString() });
  }
}

function doPost(e) {
  try {
    var req = extraerDatosPeticion(e);
    if (req.action !== "") return manejarPeticionApi(req.action, req.payload);
    return responderJSON({ status: "OK", mensaje: "Servidor Activo (POST)" });
  } catch (err) {
    return responderJSON({ status: "ERROR", mensaje: "Excepción POST: " + err.toString() });
  }
}

function manejarPeticionApi(action, payload) {
  // GETs NO usan lock
  if (action === "obtenerTasas" || 
      action === "obtenerSaldos" || 
      action === "obtenerCuentas" ||
      action === "obtenerEstadoCuenta" ||
      action === "obtenerMaestroCuentas" ||
      action === "obtenerTasasHistorico"||
      action === "obtenerTasasPorFecha" ||
      action === "verificarEstadoDelDia"||
      action === "buscarTrabajador" ||
      action === "obtenerConsultasConFecha" ||
      action === "obtenerResumenGerencial" ||
      action === "obtenerPendientes" ||
      action === "obtenerPendientesPorPagar" ||
      action === "buscarGastos" ||
      action === "obtenerEstadisticas" ||
      action === "obtenerCierresDelRango" ||
      action === "obtenerDetalleCierre" ||
      action === "obtenerHistorialPrestamos" ||
      action === "obtenerDetallePorCategoria" ||
      action === "obtenerConciliacionPorCuenta" ||
      action === "obtenerDetalleRecibo" ||
      action === "obtenerEstadoFinanciero" ||
      action === "obtenerResumenCierreDiario" ||
      action === "obtenerResumenDiarioPorCuenta") {
      var resG = { status: "ERROR", mensaje: "Acción: " + action };
      try {
      if (action === "obtenerTasas") resG = obtenerTasasConfig();
      else if (action === "obtenerSaldos") resG = obtenerSaldosActuales();
      else if (action === "obtenerCuentas") resG = obtenerCuentas();
      else if (action === "obtenerEstadoCuenta") resG = obtenerEstadoCuenta(payload);
      else if (action === "obtenerResumenDiarioPorCuenta") resG = obtenerResumenDiarioPorCuenta(payload);
      else if (action === "obtenerMaestroCuentas") resG = obtenerMaestroCuentas();
      else if (action === "obtenerTasasHistorico") resG = obtenerTasasHistorico();
      else if (action === "obtenerTasasPorFecha") {
        var fBuscar = payload.fecha || payload.fechaDesde || Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
        try {
          var bcv = obtenerTasa(fBuscar, "BCV");
          var usdt = obtenerTasa(fBuscar, "USDT");
          resG = { status: "SUCCESS", fecha: fBuscar, BCV: bcv, USDT: usdt };
        } catch (e) {
          resG = { status: "ERROR", mensaje: e.toString() };
        }
      }
      else if (action === "verificarEstadoDelDia") resG = verificarEstadoDelDia();
      else if (action === "buscarTrabajador") resG = buscarTrabajadorCompleto(payload);
      else if (action === "obtenerConsultasConFecha") resG = obtenerConsultasConFecha(payload);
      else if (action === "obtenerResumenGerencial") resG = obtenerResumenGerencial(payload);
      else if (action === "obtenerPendientes") resG = obtenerPendientes(payload);
      else if (action === "obtenerPendientesPorPagar") resG = obtenerPendientesPorPagar();
      else if (action === "buscarGastos") resG = buscarGastos(payload);
      else if (action === "obtenerEstadisticas") resG = obtenerEstadisticas(payload);
      else if (action === "obtenerDetallePorCategoria") resG = obtenerDetallePorCategoria(payload);
      else if (action === "obtenerConciliacionPorCuenta") resG = obtenerConciliacionPorCuenta(payload);
      else if (action === "obtenerCierresDelRango") resG = obtenerCierresDelRango(payload);
      else if (action === "obtenerDetalleCierre") resG = obtenerDetalleCierre(payload);
      else if (action === "obtenerHistorialPrestamos") resG = obtenerHistorialPrestamos(payload);
      else if (action === "obtenerDetalleRecibo") resG = obtenerDetalleRecibo(payload);
      else if (action === "obtenerEstadoFinanciero") resG = obtenerEstadoFinanciero(payload);
      else if (action === "obtenerResumenCierreDiario") resG = obtenerResumenCierreDiario(payload);
      else if (action === "auditarIntegridadSaldos") resG = auditarIntegridadSaldos(payload ? payload.dryRun : true);
    } catch (err) {
      return responderJSON({ status: "ERROR", mensaje: "Excepción GET: " + err.toString() });
    }
    return responderJSON(resG);
  }

  // POSTs SÍ usan lock
  var lock = LockService.getScriptLock();
  try {
    if (!lock.tryLock(30000)) {
      return responderJSON({ status: "ERROR", mensaje: "Servidor ocupado." });
    }
    var res = { status: "ERROR", mensaje: "Acción: " + action };
    if (action === "actualizarTasas") res = actualizarTasas(payload);
    else if (action === "backfillTasasHistoricas") res = backfillTasasHistoricas(payload);
    else if (action === "guardarTasaDelDia") res = guardarTasaDelDia(payload);
    else if (action === "actualizarSaldosYTasas") res = actualizarSaldosYTasas(payload);
    else if (action === "registrarCierreJornada") res = registrarCierreJornada(payload);
    else if (action === "obtenerIngresosDeclaradosDelDia") res = obtenerIngresosDeclaradosDelDia(payload);
    else if (action === "procesarOperacionTrabajador") res = procesarOperacionTrabajador(payload);
    else if (action === "registrarTransaccion") res = registrarTransaccion(payload);
    else if (action === "registrarOperacion") res = registrarOperacion(payload);
    else if (action === "registrarIngreso") res = registrarIngreso(payload);
    else if (action === "registrarFaltante") res = registrarFaltante(payload);
    else if (action === "registrarPrestamoTrabajador" || action === "registrarPrestamo") res = registrarPrestamoTrabajador(payload);
    else if (action === "obtenerMovimientosDelDia") res = obtenerMovimientosDelDia(payload);
    else if (action === "obtenerDashboard") res = obtenerDashboard(payload);
    else if (action === "registrarPendiente") res = registrarPendiente(payload);
    else if (action === "marcarPendientePagado") res = marcarPendientePagado(payload);
    else if (action === "registrarCompraDivisa") res = registrarCompraDivisa(payload);
    else if (action === "registrarTraspaso") res = registrarTraspaso(payload);
    else if (action === "registrarCargoFijo") res = registrarCargoFijoMensual(payload);
    else if (action === "anularOperacion") res = anularOperacion(payload);
    else if (action === "registrarNuevoTrabajador") res = registrarNuevoTrabajador(payload);
    else if (action === "darDeBajaTrabajador") res = darDeBajaTrabajador(payload);
    return responderJSON(res);
  } catch (err) {
    return responderJSON({ status: "ERROR", mensaje: "Excepción POST: " + err.toString() });
    } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

// ============================================================================
// 1. TASAS Y SALDOS
// ============================================================================

function obtenerTasasConfig() {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("CONFIG") || ss.getSheetByName("TASAS");
  if (!sheet) return { status: "ERROR", mensaje: "No existe CONFIG", tasaUSD: 827.74, tasaUSDT: 965.00 };
  var data = sheet.getDataRange().getValues();
  var tasas = {
    BCV: 827.74, USDT: 965.00, USD_PARALELO: 950.00, EUR: 900.00,
    COMISION_INTERBANCARIA: 0.003,
    COMISION_CREDICARD: 0.25,
    COMISION_BANCO: 0.75
  };
  for (var i = 1; i < data.length; i++) {
    var clave = data[i][0] ? data[i][0].toString().toUpperCase().trim() : "";
    var valor = limpiarNumero(data[i][1]);
    if (clave === "BCV" || clave === "USD" || clave === "TASAUSD") tasas.BCV = valor;
    else if (clave === "USDT" || clave === "TASAUSDT") tasas.USDT = valor;
    else if (clave === "EUR" || clave === "EURO") tasas.EUR = valor;
    else if (clave === "USD_PARALELO" || clave === "PARALELO") tasas.USD_PARALELO = valor;
    else if (clave === "COMISION_INTERBANCARIA") tasas.COMISION_INTERBANCARIA = valor;
    else if (clave === "COMISION_CREDICARD") tasas.COMISION_CREDICARD = valor;
    else if (clave === "COMISION_BANCO") tasas.COMISION_BANCO = valor;
    else if (clave === "USDT_SEED") tasas.USDT_SEED = valor;
    else if (clave === "BCV_SEED") tasas.BCV_SEED = valor;
  }
  var ratioMargen = 1.2487033;
if (tasas.USDT_SEED && tasas.BCV_SEED && tasas.BCV_SEED > 0) {
  ratioMargen = tasas.USDT_SEED / tasas.BCV_SEED;
}
return {
  status: "SUCCESS", tasas: tasas,
  tasaUSD: tasas.BCV, tasaUSDT: tasas.USDT,
  comisionCredicard: tasas.COMISION_CREDICARD,
  comisionBanco: tasas.COMISION_BANCO,
  ratioMargen: ratioMargen,
  usdtSeed: tasas.USDT_SEED || 0,
  bcvSeed: tasas.BCV_SEED || 0
};
}

function obtenerSaldosActuales() {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("SALDOS");
  if (!sheet) return { status: "ERROR", mensaje: "No existe SALDOS", saldos: [], saldosMap: {} };
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { status: "SUCCESS", saldos: [], saldosMap: {} };
  var data = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
  var saldosArray = [];
  var saldosMap = {};
  for (var i = 0; i < data.length; i++) {
    var cuenta = data[i][0] ? data[i][0].toString().trim() : "";
    if (cuenta !== "") {
      var monto = limpiarNumero(data[i][1]);
      saldosArray.push({ cuenta: cuenta, monto: monto });
      saldosMap[cuenta] = monto;
    }
  }
  var respuesta = { status: "SUCCESS", saldos: saldosArray, saldosMap: saldosMap };
  return respuesta;
}

function obtenerCuentas() {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("SALDOS");
  if (!sheet) return { status: "ERROR", cuentas: [] };
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { status: "SUCCESS", cuentas: [] };
  var data = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  var cuentas = [];
  for (var i = 0; i < data.length; i++) {
    var nombre = data[i][0] ? data[i][0].toString().trim() : "";
    if (nombre !== "") cuentas.push(nombre);
  }
  return { status: "SUCCESS", cuentas: cuentas };
}

function obtenerMaestroCuentas() {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("MAESTRO_CUENTAS");
  if (!sheet) {
    sheet = ss.insertSheet("MAESTRO_CUENTAS");
    sheet.appendRow(["Nombre", "Moneda", "Afecta_Cierre"]);
  }
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return { status: "SUCCESS", cuentas: [] };
  }
  var data = sheet.getRange(2, 1, lastRow - 1, 3).getValues();
  var cuentas = [];
  for (var i = 0; i < data.length; i++) {
    var nombre = data[i][0] ? data[i][0].toString().trim() : "";
    if (nombre !== "") {
      cuentas.push({
        nombre: nombre,
        moneda: data[i][1] ? data[i][1].toString().trim().toUpperCase() : "BS",
        afectaCierre: data[i][2] === true || (data[i][2] && data[i][2].toString().toUpperCase() === "SI") || data[i][2] === "S"
      });
    }
  }
  return { status: "SUCCESS", cuentas: cuentas };
}

function obtenerSaldoCuenta(sheetSaldos, nombreCuenta) {
  var lastRow = sheetSaldos.getLastRow();
  if (lastRow < 2) return 0.0;
  var data = sheetSaldos.getRange(2, 1, lastRow - 1, 2).getValues();
  var keyCleanBuscada = nombreCuenta.toUpperCase().replace(/[_ ]/g, "");
  for (var i = 0; i < data.length; i++) {
    var ctaFila = data[i][0] ? data[i][0].toString().trim() : "";
    var keyCleanFila = ctaFila.toUpperCase().replace(/[_ ]/g, "");
    if (keyCleanFila === keyCleanBuscada) {
      return limpiarNumero(data[i][1]);
    }
  }
  return 0.0;
}

// ============================================================================
// 2. TASAS Y FUENTE DE VERDAD CAMBIARIA (HOJA TASAS)
// ============================================================================

function obtenerHojaTasas(ss) {
  if (!ss) ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("TASAS");
  if (!sheet) {
    sheet = ss.insertSheet("TASAS");
    sheet.appendRow(["FECHA", "FUENTE", "MONEDA_BASE", "MONEDA_COTIZADA", "VALOR", "USUARIO", "TIMESTAMP"]);
  }
  return sheet;
}

function obtenerTasa(fecha, fuente) {
  var fuenteNorm = (fuente || "BCV").toString().toUpperCase().trim();
  var fechaBusqueda = fecha ? fecha.toString().substring(0, 10) : Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("TASAS");
  
  if (sheet) {
    var lastRow = sheet.getLastRow();
    if (lastRow >= 2) {
      var data = sheet.getRange(2, 1, lastRow - 1, 7).getValues();
      var mejorTasa = null;
      var mejorFecha = "";

      for (var i = 0; i < data.length; i++) {
        var row = data[i];
        var fRow = _normalizarFecha(row[0], "America/Caracas");
        var fuenteRow = (row[1] || "").toString().trim().toUpperCase();
        var valor = limpiarNumero(row[4]);

        if (fuenteRow === fuenteNorm && fRow !== "" && fRow <= fechaBusqueda && valor > 0) {
          if (mejorFecha === "" || fRow > mejorFecha) {
            mejorFecha = fRow;
            mejorTasa = valor;
          }
        }
      }
      if (mejorTasa !== null && mejorTasa > 0) return mejorTasa;
    }
  }

  // Fallback 1: TASAS_HISTORICO
  try {
    var tf = obtenerTasaPorFecha(fechaBusqueda);
    if (tf && tf[fuenteNorm] && tf[fuenteNorm] > 0) return tf[fuenteNorm];
    if (tf && tf.BCV && tf.BCV > 0) return tf.BCV;
  } catch (e) {}

  // Fallback 2: CONFIG (la tasa actual)
  try {
    var cfg = obtenerTasasConfig();
    if (cfg && cfg.tasas && cfg.tasas[fuenteNorm] && cfg.tasas[fuenteNorm] > 0) return cfg.tasas[fuenteNorm];
    if (cfg && cfg.tasas && cfg.tasas.BCV && cfg.tasas.BCV > 0) return cfg.tasas.BCV;
    if (cfg && cfg.tasaUSD && cfg.tasaUSD > 0) return cfg.tasaUSD;
  } catch (e) {}
  
  return 1.0;
}

function actualizarTasas(payload) {
  if (!payload || typeof payload !== "object") {
    return { status: "ERROR", mensaje: "Payload de tasas inválido" };
  }

  var ss = obtenerSpreadsheet();
  var sheetConfig = ss.getSheetByName("CONFIG");
  var sheetTasas = obtenerHojaTasas(ss);

  var fechaHoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  var timestamp = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd HH:mm:ss");
  var usuario = (payload.usuario || payload.USUARIO || "SISTEMA").toString().trim();

  var mapaTasas = {};
  if (payload.BCV !== undefined || payload.tasaUSD !== undefined) {
    mapaTasas["BCV"] = limpiarNumero(payload.BCV !== undefined ? payload.BCV : payload.tasaUSD);
  }
  if (payload.USDT !== undefined || payload.tasaUSDT !== undefined) {
    mapaTasas["USDT"] = limpiarNumero(payload.USDT !== undefined ? payload.USDT : payload.tasaUSDT);
  }
  if (payload.USD_PARALELO !== undefined || payload.tasaUSDTParalelo !== undefined || payload.PARALELO !== undefined) {
    mapaTasas["USD_PARALELO"] = limpiarNumero(payload.USD_PARALELO !== undefined ? payload.USD_PARALELO : (payload.tasaUSDTParalelo !== undefined ? payload.tasaUSDTParalelo : payload.PARALELO));
  }
  if (payload.EUR !== undefined || payload.tasaEUR !== undefined) {
    mapaTasas["EUR"] = limpiarNumero(payload.EUR !== undefined ? payload.EUR : payload.tasaEUR);
  }

  var contador = 0;

  // 1. Escribir en CONFIG (tasa actual para compatibilidad)
  if (sheetConfig) {
    var dataC = sheetConfig.getDataRange().getValues();
    for (var fuente in mapaTasas) {
      var val = mapaTasas[fuente];
      if (val <= 0) continue;
      var act = false;
      for (var i = 1; i < dataC.length; i++) {
        var clave = dataC[i][0] ? dataC[i][0].toString().toUpperCase().trim() : "";
        if ((fuente === "BCV" && (clave === "BCV" || clave === "USD")) ||
            (fuente === "USDT" && clave === "USDT") ||
            (fuente === "EUR" && (clave === "EUR" || clave === "EURO")) ||
            (fuente === "USD_PARALELO" && (clave === "USD_PARALELO" || clave === "USDT_PARALELO" || clave === "PARALELO"))) {
          sheetConfig.getRange(i + 1, 2).setValue(val);
          act = true;
          break;
        }
      }
      if (!act) {
        sheetConfig.appendRow([fuente, val]);
      }
    }
  }

  // 2. Insertar SIEMPRE nueva fila en TASAS con timestamp
  for (var fFuente in mapaTasas) {
    var valorTasa = mapaTasas[fFuente];
    if (valorTasa <= 0) continue;

    var monedaBase = "USD";
    var monedaCotizada = "BS";
    if (fFuente === "EUR") monedaBase = "EUR";

    var tipoFuente = (payload.fuente || payload.FUENTE || fFuente).toString().toUpperCase();
    if (tipoFuente !== "MANUAL" && tipoFuente !== "BCV" && tipoFuente !== "USDT" && tipoFuente !== "USD_PARALELO" && tipoFuente !== "EUR") {
      tipoFuente = fFuente;
    }

    sheetTasas.appendRow([
      fechaHoy,
      tipoFuente,
      monedaBase,
      monedaCotizada,
      valorTasa,
      usuario,
      timestamp
    ]);
    contador++;
  }

  // Guardar también en TASAS_HISTORICO por compatibilidad
  try {
    guardarTasaDelDia({
      BCV: mapaTasas["BCV"] || 0,
      USDT: mapaTasas["USDT"] || 0,
      EUR: mapaTasas["EUR"] || 0,
      USD_PARALELO: mapaTasas["USD_PARALELO"] || 0
    });
  } catch (e) {}

  return {
    status: "SUCCESS",
    mensaje: "Tasas actualizadas correctamente",
    actualizados: contador,
    fecha: fechaHoy
  };
}

function backfillTasasHistoricas(payloadOrDryRun) {
  var dryRun = true;
  if (payloadOrDryRun === false || (typeof payloadOrDryRun === "object" && payloadOrDryRun.dryRun === false) || payloadOrDryRun === "false") {
    dryRun = false;
  }

  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  if (!sheetHist) {
    return { status: "ERROR", mensaje: "No existe la hoja HISTORIAL" };
  }

  var lastRow = sheetHist.getLastRow();
  if (lastRow < 2) {
    return { status: "SUCCESS", dryRun: dryRun, totalFilas: 0, modificadas: 0, sinTasa: 0, detalles: [] };
  }

  var data = sheetHist.getRange(2, 1, lastRow - 1, 19).getValues();
  var modificadas = 0;
  var sinTasa = 0;
  var omitidasConTasa = 0;
  var detalles = [];

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var idTx = row[0] ? row[0].toString().trim() : "";
    if (!idTx || idTx.indexOf("TX-") !== 0) continue;

    var tasaExistente = row[16] !== undefined && row[16] !== "" ? limpiarNumero(row[16]) : 0;
    if (tasaExistente > 0) {
      omitidasConTasa++;
      continue;
    }

    var fecha = _normalizarFecha(row[1], "America/Caracas");
    var moneda = (row[6] || "BS").toString().trim().toUpperCase();
    var monto = limpiarNumero(row[5] || row[7] || 0);
    var fuente = moneda === "USDT" ? "USDT" : (moneda === "EUR" ? "EUR" : "BCV");

    var tasaEncontrada = 0;

    // 1. Buscar en TASAS
    try {
      tasaEncontrada = obtenerTasa(fecha, fuente);
    } catch (e1) {
      // 2. Fallback a TASAS_HISTORICO
      try {
        var tasaHist = obtenerTasaPorFecha(fecha);
        if (tasaHist) {
          if (fuente === "USDT") tasaEncontrada = tasaHist.USDT || tasaHist.BCV;
          else if (fuente === "EUR") tasaEncontrada = tasaHist.EUR || tasaHist.BCV;
          else tasaEncontrada = tasaHist.BCV;
        }
      } catch (e2) {}
    }

    // 3. Fallback a tasaUSD de la columna 10/K si ya venía en el registro legado
    if (tasaEncontrada <= 0 && row[10] && limpiarNumero(row[10]) > 0) {
      tasaEncontrada = limpiarNumero(row[10]);
    }

    if (tasaEncontrada > 0) {
      var montoBs = (moneda === "USD" || moneda === "USDT" || moneda === "EUR") ? (monto * tasaEncontrada) : monto;
      modificadas++;
      detalles.push({
        fila: i + 2,
        idTx: idTx,
        fecha: fecha,
        moneda: moneda,
        monto: monto,
        tasa: tasaEncontrada,
        fuenteTasa: "BACKFILL",
        montoBs: montoBs,
        estado: "OK"
      });

      if (!dryRun) {
        sheetHist.getRange(i + 2, 17).setValue(tasaEncontrada);
        sheetHist.getRange(i + 2, 18).setValue("BACKFILL");
        sheetHist.getRange(i + 2, 19).setValue(montoBs);
        try { sheetHist.getRange(i + 2, 17).clearNote(); } catch (eNote) {}
      }
    } else {
      sinTasa++;
      var nota = "AUDITORÍA: Tasa no encontrada para fecha " + fecha + " y fuente " + fuente;
      detalles.push({
        fila: i + 2,
        idTx: idTx,
        fecha: fecha,
        moneda: moneda,
        monto: monto,
        tasa: null,
        fuenteTasa: null,
        montoBs: null,
        estado: "SIN_TASA",
        nota: nota
      });

      if (!dryRun) {
        sheetHist.getRange(i + 2, 17).setNote(nota);
      }
    }
  }

  return {
    status: "SUCCESS",
    dryRun: dryRun,
    totalFilas: data.length,
    modificadas: modificadas,
    sinTasa: sinTasa,
    omitidasConTasa: omitidasConTasa,
    detalles: detalles
  };
}

function guardarTasaDelDia(payload) {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("TASAS_HISTORICO");
  if (!sheet) return { status: "ERROR", mensaje: "No existe TASAS_HISTORICO" };

  var fechaHoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  var bcv = limpiarNumero(payload.BCV || 0);
  var usdt = limpiarNumero(payload.USDT || 0);
  var eur = limpiarNumero(payload.EUR || 0);
  var paralelo = limpiarNumero(payload.USD_PARALELO || 0);

  var lastRow = sheet.getLastRow();
  var data = lastRow >= 2 ? sheet.getRange(2, 1, lastRow - 1, 5).getValues() : [];

  for (var i = 0; i < data.length; i++) {
    var fechaFila = "";
    try {
      var f = data[i][0];
      if (f instanceof Date) fechaFila = Utilities.formatDate(f, "America/Caracas", "yyyy-MM-dd");
      else fechaFila = f.toString().substring(0, 10);
    } catch (e) { fechaFila = data[i][0].toString().substring(0, 10); }

    if (fechaFila === fechaHoy) {
      sheet.getRange(i + 2, 1, 1, 5).setValues([[fechaHoy, bcv, usdt, eur, paralelo]]);
      return { status: "SUCCESS", mensaje: "Tasa del día actualizada", fecha: fechaHoy };
    }
  }

  sheet.appendRow([fechaHoy, bcv, usdt, eur, paralelo]);
  return { status: "SUCCESS", mensaje: "Tasa del día guardada", fecha: fechaHoy };
}

function obtenerTasasHistorico() {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("TASAS_HISTORICO");
  if (!sheet) return { status: "ERROR", historico: [] };

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { status: "SUCCESS", historico: [] };

  var data = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
  var historico = [];
  for (var i = 0; i < data.length; i++) {
    var fecha = "";
    try {
      var f = data[i][0];
      if (f instanceof Date) fecha = Utilities.formatDate(f, "America/Caracas", "yyyy-MM-dd");
      else fecha = f.toString().substring(0, 10);
    } catch (e) { fecha = data[i][0].toString().substring(0, 10); }

    historico.push({
      fecha: fecha,
      BCV: limpiarNumero(data[i][1]),
      USDT: limpiarNumero(data[i][2]),
      EUR: limpiarNumero(data[i][3]),
      USD_PARALELO: limpiarNumero(data[i][4])
    });
  }
  return { status: "SUCCESS", historico: historico };
}

function obtenerTasaPorFecha(fecha) {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("TASAS_HISTORICO");
  if (!sheet) return null;

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;

  var data = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
  for (var i = 0; i < data.length; i++) {
    // ESTA ES LA MAGIA: Convierte "27/10/2026" a "2026-10-27" para poder compararlo
    var fechaFila = _normalizarFecha(data[i][0], "America/Caracas"); 
    
    if (fechaFila === fecha) {
      return {
        fecha: fecha,
        BCV: limpiarNumero(data[i][1]),
        USDT: limpiarNumero(data[i][2]),
        EUR: limpiarNumero(data[i][3]),
        USD_PARALELO: limpiarNumero(data[i][4])
      };
    }
  }
  return null;
}

function _r2(num) {
  var val = limpiarNumero(num);
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

function obtenerTasa(fecha, fuente) {
  var fuenteNorm = (fuente || "BCV").toString().toUpperCase().trim();
  var fechaNorm = fecha ? fecha.toString().substring(0, 10) : "";
  if (fechaNorm) {
    try {
      var tf = obtenerTasaPorFecha(fechaNorm);
      if (tf && tf[fuenteNorm] && tf[fuenteNorm] > 0) return tf[fuenteNorm];
      if (tf && tf.BCV && tf.BCV > 0) return tf.BCV;
    } catch (e) {}
  }
  try {
    var cfg = obtenerTasasConfig();
    if (cfg && cfg.tasas && cfg.tasas[fuenteNorm] && cfg.tasas[fuenteNorm] > 0) return cfg.tasas[fuenteNorm];
    if (cfg && cfg.tasas && cfg.tasas.BCV && cfg.tasas.BCV > 0) return cfg.tasas.BCV;
    if (cfg && cfg.tasaUSD && cfg.tasaUSD > 0) return cfg.tasaUSD;
  } catch (e) {}
  return 1.0;
}

function buscarCuenta(nombreCuenta) {
  var nombreClean = (nombreCuenta || "").toString().trim();
  if (!nombreClean) return { cuentaId: "", nombre: "", moneda: "BS" };

  try {
    var mc = obtenerMaestroCuentas();
    if (mc && mc.cuentas && mc.cuentas.length > 0) {
      var keyBuscada = nombreClean.toUpperCase().replace(/[_ ]/g, "");
      for (var i = 0; i < mc.cuentas.length; i++) {
        var c = mc.cuentas[i];
        var keyFila = (c.nombre || "").toUpperCase().replace(/[_ ]/g, "");
        if (keyFila === keyBuscada) {
          return {
            cuentaId: c.nombre,
            nombre: c.nombre,
            moneda: (c.moneda || "BS").toUpperCase()
          };
        }
      }
    }
  } catch (e) {}

  var nameUpper = nombreClean.toUpperCase();
  var moneda = "BS";
  if (nameUpper.indexOf("USDT") !== -1 || nameUpper.indexOf("BINANCE") !== -1) {
    moneda = "USDT";
  } else if (nameUpper.indexOf("USD") !== -1 || nameUpper.indexOf("DOLAR") !== -1 || nameUpper.indexOf("DÓLAR") !== -1 || nameUpper.indexOf("CASH USD") !== -1) {
    moneda = "USD";
  } else if (nameUpper.indexOf("EUR") !== -1 || nameUpper.indexOf("EURO") !== -1) {
    moneda = "EUR";
  }

  return {
    cuentaId: nombreClean,
    nombre: nombreClean,
    moneda: moneda
  };
}

function monedaDeCuenta(nombreCuenta) {
  var c = buscarCuenta(nombreCuenta);
  return c ? c.moneda : "BS";
}

function obtenerDiaSiguienteHabil(fechaStr) {
  var fecha = new Date(fechaStr + "T12:00:00");
  fecha.setDate(fecha.getDate() + 1);
  var diaSemana = fecha.getDay();
  if (diaSemana === 6) fecha.setDate(fecha.getDate() + 2);
  else if (diaSemana === 0) fecha.setDate(fecha.getDate() + 1);
  return Utilities.formatDate(fecha, "America/Caracas", "yyyy-MM-dd");
}

// ============================================================================
// 3. TRABAJADORES
// ============================================================================

function buscarTrabajadorCompleto(params) {
  var busqueda = "";
  if (params) busqueda = (params.cedula || params.ci || params.id || params.busqueda || "").toString().trim().toUpperCase();
  if (busqueda === "" && typeof params === "string") busqueda = params.trim().toUpperCase();
  
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("NOMINA_PERSONAL") || ss.getSheetByName("TRABAJADORES") || ss.getSheetByName("PERSONAL");
  if (!sheet) return { status: "ERROR", encontrado: false, mensaje: "No existe pestaña de trabajadores" };
  
  var data = sheet.getDataRange().getValues();
  var cleanBusquedaNum = busqueda.replace(/[^0-9]/g, "");
  var resultados = [];
  
  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var cedulaFila = (row[2] || row[0] || "").toString().trim();
    var nombreFila = (row[1] || "").toString().trim().toUpperCase();
    var cleanCedulaFila = cedulaFila.replace(/[^0-9]/g, "");
    
    var coincide = false;
    if (cleanBusquedaNum !== "" && cleanCedulaFila === cleanBusquedaNum) coincide = true;
    else if (busqueda !== "" && nombreFila.indexOf(busqueda) !== -1) coincide = true;
    
    if (coincide) {
      var fechaIng = "2026-01-01";
      if (row[4]) {
        try { fechaIng = Utilities.formatDate(new Date(row[4]), "America/Caracas", "yyyy-MM-dd"); }
        catch (e) { fechaIng = row[4].toString().substring(0, 10); }
      }
      var adicionales = [];
      if (row[12]) {
        try { adicionales = JSON.parse(row[12].toString()); if (!Array.isArray(adicionales)) adicionales = []; } catch (e) { adicionales = []; }
      }
      var itemTrabajador = {
        status: "SUCCESS", encontrado: true,
        nombre: row[1] ? row[1].toString() : "Sin Nombre",
        cedula: cedulaFila, 
        cargo: row[3] ? row[3].toString() : "",
        fechaIngreso: fechaIng,
        sueldoBase: limpiarNumero(row[5]), 
        ayudaFamiliar: limpiarNumero(row[6]),
        frecuencia: row[7] ? row[7].toString() : "", 
        estado: row[8] ? row[8].toString() : "",
        deudaPendiente: limpiarNumero(row[9] || 0), 
        bonoAlimenticio: limpiarNumero(row[10] || 0),
        fechaEgreso: row[11] ? row[11].toString().substring(0, 10) : "", 
        adicionales: adicionales
      };
      resultados.push(itemTrabajador);
    }
  }

  if (resultados.length > 0) {
    var respuesta = {};
    for (var k in resultados[0]) {
      respuesta[k] = resultados[0][k];
    }
    respuesta.resultados = resultados;
    return respuesta;
  }

  return { status: "SUCCESS", encontrado: false, debug: "Trabajador no encontrado" };
}

// ============================================================================
// 4. CONSULTAS
// ============================================================================

function obtenerConsultasConFecha(params) {
  var fechaDesde = "";
  var fechaHasta = "";
  if (params) {
    fechaDesde = (params.fechaDesde || params.fecha || params.date || "").toString().trim();
    fechaHasta = (params.fechaHasta || params.fecha || params.date || fechaDesde).toString().trim();
  }
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("HISTORIAL");
  if (!sheet) return { status: "ERROR", mensaje: "Falta HISTORIAL", movimientos: [], gastos: [], totalEgresos: 0, totalNomina: 0, totalVentas: 0 };

  var movimientos = [];
  var gastos = [];
  var totalEgresos = 0.0, totalNomina = 0.0, totalVentas = 0.0, totalComisiones = 0.0;
  var resumenCat = {}, resumenTipo = {};
  var tz = "America/Caracas";

  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    var data = sheet.getRange(2, 1, lastRow - 1, 19).getValues();
    for (var i = 0; i < data.length; i++) {
      var row = data[i];
      var idTx = row[0] ? row[0].toString().trim().toUpperCase() : "";
      if (idTx.indexOf("TX-") !== 0) continue;

      var f = "";
      try {
        var valFecha = row[1];
        if (valFecha instanceof Date) f = Utilities.formatDate(valFecha, tz, "yyyy-MM-dd");
        else f = valFecha.toString().substring(0, 10);
      } catch (err) { f = row[1].toString().substring(0, 10); }

      var enRango = false;
      if (fechaDesde === "" && fechaHasta === "") enRango = true;
      else if (f >= fechaDesde && f <= fechaHasta) enRango = true;

      if (enRango) {
        var tipo = row[2] ? row[2].toString().toUpperCase() : "OPERACION";
        var monto = limpiarNumero(row[5]);
        var montoNeto = limpiarNumero(row[7]);
        var comision = limpiarNumero(row[8]);
        var categoria = row[12] ? row[12].toString() : "";
        var monedaVal = row[6] ? row[6].toString() : "BS";

        var tasaVal = (row[16] !== undefined && row[16] !== "") ? limpiarNumero(row[16]) : limpiarNumero(row[10]);
        var fuenteTasaVal = row[17] ? row[17].toString() : (tasaVal > 0 ? "BCV" : "");
        var montoBsVal = (row[18] !== undefined && row[18] !== "") ? limpiarNumero(row[18]) : ((monedaVal === "USD" || monedaVal === "USDT") ? monto * tasaVal : monto);

        var mov = {
          idTx: idTx, fecha: f, tipo: tipo,
          origen: row[3] ? row[3].toString() : "",
          destino: row[4] ? row[4].toString() : "",
          monto: monto, moneda: monedaVal,
          montoNeto: montoNeto, comision: comision,
          concepto: row[9] ? row[9].toString() : "",
          tasaUsd: limpiarNumero(row[10]),
          tasaUsdt: limpiarNumero(row[11]),
          tasa: tasaVal,
          fuenteTasa: fuenteTasaVal,
          montoBs: montoBsVal,
          categoria: categoria
        };
        movimientos.push(mov);

        if ((tipo.indexOf("EGRESO") !== -1 || tipo.indexOf("GASTO") !== -1 || tipo.indexOf("CARGO") !== -1) && categoria !== "PRESTAMO_TRABAJADOR" && categoria !== "PRESTAMO" && tipo !== "PRESTAMO") {
          totalEgresos += monto; gastos.push(mov);
        } else if (tipo.indexOf("NOMINA") !== -1 || tipo.indexOf("PAGO_NOMINA") !== -1 || tipo.indexOf("LIQUIDACION") !== -1) {
          totalNomina += monto; gastos.push(mov);
        } else if (tipo.indexOf("VENTA") !== -1 || tipo.indexOf("CIERRE") !== -1) {
          totalVentas += montoNeto;
        }
        if (comision > 0) totalComisiones += comision;
        if (categoria !== "") {
          if (!resumenCat[categoria]) resumenCat[categoria] = 0;
          resumenCat[categoria] += monto;
        }
        if (!resumenTipo[tipo]) resumenTipo[tipo] = 0;
        resumenTipo[tipo] += monto;
      }
    }
  }

  var arrCat = [];
  for (var c in resumenCat) arrCat.push({ categoria: c, totalBs: resumenCat[c] });
  var arrTipo = [];
  for (var t in resumenTipo) arrTipo.push({ tipo: t, totalBs: resumenTipo[t] });

  var difCambiaria = null;
  if (fechaDesde !== "") {
    difCambiaria = calcularDiferenciaCambiariaDia(fechaDesde, totalVentas);
  }

  return {
    status: "SUCCESS", movimientos: movimientos, gastos: gastos,
    totales: { registros: movimientos.length, egresos: totalEgresos, nomina: totalNomina, ventas: totalVentas, comisiones: totalComisiones },
    resumenPorCategoria: arrCat, resumenPorTipo: arrTipo,
    totalEgresos: totalEgresos, totalNomina: totalNomina, totalVentas: totalVentas,
    diferenciaCambiaria: difCambiaria
  };
}

// ============================================================================
// 5. CÁLCULO DIFERENCIA CAMBIARIA
// ============================================================================

function calcularDiferenciaCambiariaDia(fechaCierre, montoBsVendido) {
  if (!fechaCierre || montoBsVendido <= 0) return null;

  var tasaCierre = obtenerTasaPorFecha(fechaCierre);
  if (!tasaCierre || !tasaCierre.BCV) return null;

  var diaSiguiente = obtenerDiaSiguienteHabil(fechaCierre);
  var tasaAcred = obtenerTasaPorFecha(diaSiguiente);

  var valorCierre = montoBsVendido / tasaCierre.BCV;
  var valorAcred = null;
  var difAcred = null;

  if (tasaAcred && tasaAcred.BCV) {
    valorAcred = montoBsVendido / tasaAcred.BCV;
    difAcred = valorAcred - valorCierre;
  }

  return {
    fechaCierre: fechaCierre,
    fechaAcreditacion: diaSiguiente,
    montoBsVendido: montoBsVendido,
    tasaCierre: tasaCierre.BCV,
    tasaAcreditacion: tasaAcred ? tasaAcred.BCV : 0,
    valorCierre: valorCierre,
    valorAcreditacion: valorAcred || 0,
    diferenciaUSD: difAcred || 0,
    diferenciaPct: valorCierre > 0 ? ((difAcred || 0) / valorCierre * 100) : 0
  };
}

function guardarDiferenciaCambiaria(idCierre, fechaCierre, montoBs) {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("DIFERENCIAS_CAMBIARIAS");
  if (!sheet) return null;

  var calc = calcularDiferenciaCambiariaDia(fechaCierre, montoBs);
  if (!calc) return null;

  sheet.appendRow([
    idCierre,
    fechaCierre,
    montoBs,
    calc.tasaCierre,
    calc.tasaAcreditacion,
    calc.valorCierre,
    calc.valorAcreditacion,
    calc.diferenciaUSD
  ]);

  return calc;
}

// ============================================================================
// 6. CIERRE DE JORNADA
// ============================================================================
function registrarCierreJornada(payload) {
  var ss = obtenerSpreadsheet();
  var sheetHistorial = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  var sheetCierres = ss.getSheetByName("HISTORIAL_CIERRES");

  if (!sheetHistorial) return { status: "ERROR", mensaje: "No existe HISTORIAL" };
  if (!sheetSaldos) return { status: "ERROR", mensaje: "No existe SALDOS" };

  var fechaOpStr = (payload.fechaOperativa || payload.fechaOperacion || "").toString().trim();
  var fechaCierre = new Date();
  if (fechaOpStr !== "") {
    try {
      var fp = new Date(fechaOpStr + "T12:00:00");
      if (!isNaN(fp.getTime())) fechaCierre = fp;
    } catch (e) {}
  }
  var fechaOp = Utilities.formatDate(fechaCierre, "America/Caracas", "yyyy-MM-dd");
  
  // ===== CANDADO ANTI-DUPLICIDAD DE CIERRES =====
  // NOTA: Si estás probando y te da error de "ya existe", borra la fila en HISTORIAL e HISTORIAL_CIERRES.
  var histCheckCierre = sheetHistorial.getDataRange().getValues();
  for (var hc2 = 1; hc2 < histCheckCierre.length; hc2++) {
    var tipoHC2 = (histCheckCierre[hc2][2] || "").toString().toUpperCase();
    var fechaHC2 = _normalizarFecha(histCheckCierre[hc2][1], "America/Caracas");
    
    if (fechaHC2 === fechaOp && tipoHC2.indexOf("CIERRE") === 0) {
      return { 
        status: "ERROR", 
        mensaje: "Ya existe un cierre registrado para la fecha " + fechaOp + ". No se puede duplicar." 
      };
    }
  }
  // ===== FIN CANDADO =====

  // === AUTO-CÁLCULO DE GASTOS Y PRÉSTAMOS DESDE LA VENTA DEL DÍA ===
  var totalVentaDiaUsado = 0;
  var histCheck = sheetHistorial.getDataRange().getValues();
  for (var hc = 1; hc < histCheck.length; hc++) {
    var rowHC = histCheck[hc];
    var fechaHC = _normalizarFecha(rowHC[1], "America/Caracas");
    var origenHC = (rowHC[14] || "ACUMULADO").toString().toUpperCase();
    
    if (fechaHC === fechaOp && origenHC === "VENTA_DIA") {
      var tipoHC = (rowHC[2] || "").toString().toUpperCase();
      if (tipoHC.indexOf("EGRESO") !== -1 || tipoHC.indexOf("PRESTAMO") !== -1 || tipoHC.indexOf("GASTO") !== -1) {
        var montoHC = limpiarNumero(rowHC[5]);
        totalVentaDiaUsado += montoHC;
      }
    }
  }

  var tasaBCV = _r2(limpiarNumero(payload.tasaUSD || payload.tasaBCV || obtenerTasa(fechaOp, "BCV")));
  var tasaUSDT = _r2(limpiarNumero(payload.tasaUSDT || obtenerTasa(fechaOp, "USDT")));

  // === IDEMPOTENCIA ===
  var idempotenciaKey = (payload.idempotenciaKey || "").toString().trim();
  if (idempotenciaKey !== "") {
    var histCheck = sheetHistorial.getDataRange().getValues();
    var inicioBusqueda = histCheck.length > 100 ? histCheck.length - 100 : 1;
    for (var hi = inicioBusqueda; hi < histCheck.length; hi++) {
      var conceptoFila = histCheck[hi][9] ? histCheck[hi][9].toString() : "";
      var sufijoKey = "IDEMP:" + idempotenciaKey;
      if (conceptoFila.indexOf(sufijoKey) !== -1) {
        return {
          status: "SUCCESS", exito: true,
          idTx: histCheck[hi][0].toString(),
          mensaje: "Cierre ya registrado (idempotencia)",
          duplicado: true
        };
      }
    }
  }

  var idCierre = "CJ-" + Utilities.formatDate(fechaCierre, "America/Caracas", "yyyyMMdd") + "-" + Math.floor(Math.random() * 900 + 100);
  var marcaIdemp = idempotenciaKey !== "" ? " | IDEMP:" + idempotenciaKey : "";

  // Normalizar ítems de desglose / bancos
  var itemsArray = [];
  if (Array.isArray(payload.bancos)) {
    for (var bi = 0; bi < payload.bancos.length; bi++) {
      var b = payload.bancos[bi];
      if (!b) continue;
      var ctaB = b.cuenta || b.nombreCuenta || b.nombre || "";
      var brutoB = _r2(limpiarNumero(b.montoBruto !== undefined ? b.montoBruto : (b.bruto !== undefined ? b.bruto : (b.monto || b.punto || 0))));
      var comB = _r2(limpiarNumero(b.comision !== undefined ? b.comision : 0));
      var monB = (b.moneda || monedaDeCuenta(ctaB)).toString().toUpperCase().trim();
      if (ctaB && (brutoB > 0 || comB > 0)) {
        itemsArray.push({
          cuenta: ctaB, punto: brutoB, pagoMovil: 0, comision: comB, moneda: monB
        });
      }
    }
  } else {
    var desglose = payload.desglose || payload.cuentasDesglose || payload.partidas || null;
    if (typeof desglose === "string") {
      try { desglose = JSON.parse(desglose); } catch (e) { desglose = null; }
    }
    if (Array.isArray(desglose)) {
      for (var di = 0; di < desglose.length; di++) {
        var itemD = desglose[di];
        if (!itemD) continue;
        var ctaD = itemD.cuenta || itemD.nombre || "";
        var pD = _r2(limpiarNumero(itemD.punto || itemD.montoBruto || itemD.monto || 0));
        var pmD = _r2(limpiarNumero(itemD.pagoMovil || 0));
        var comD = _r2(limpiarNumero(itemD.comision || 0));
        var monD = (itemD.moneda || monedaDeCuenta(ctaD)).toString().toUpperCase().trim();
        if (ctaD && (pD > 0 || pmD > 0 || comD > 0)) {
          itemsArray.push({
            cuenta: ctaD, punto: pD, pagoMovil: pmD, comision: comD, moneda: monD
          });
        }
      }
    } else if (desglose && typeof desglose === "object") {
      for (var nombreCuenta in desglose) {
        var itemObj = desglose[nombreCuenta];
        var punto = 0, pagoMovil = 0, comisionObj = 0;
        var c1Activa = false, c1Pct = 0.25;
        var c2Activa = false, c2Pct = 0.75;
        var monedaItem = monedaDeCuenta(nombreCuenta);

        if (typeof itemObj === "object" && itemObj !== null) {
          punto = _r2(limpiarNumero(itemObj.punto || itemObj.montoBruto || 0));
          pagoMovil = _r2(limpiarNumero(itemObj.pagoMovil || 0));
          comisionObj = _r2(limpiarNumero(itemObj.comision || 0));
          c1Activa = itemObj.comision1Activa === true;
          c1Pct = _r2(limpiarNumero(itemObj.comision1Porcentaje || 0.25));
          c2Activa = itemObj.comision2Activa === true;
          c2Pct = _r2(limpiarNumero(itemObj.comision2Porcentaje || 0.75));
          if (itemObj.moneda) monedaItem = itemObj.moneda.toString().toUpperCase().trim();
        } else {
          punto = _r2(limpiarNumero(itemObj));
        }

        if (punto > 0 || pagoMovil > 0 || comisionObj > 0) {
          itemsArray.push({
            cuenta: nombreCuenta, punto: punto, pagoMovil: pagoMovil,
            comision: comisionObj, moneda: monedaItem,
            c1Activa: c1Activa, c1Pct: c1Pct, c2Activa: c2Activa, c2Pct: c2Pct
          });
        }
      }
    }
  }

  if (itemsArray.length === 0) {
    return { status: "ERROR", mensaje: "No hay montos válidos para registrar en el cierre." };
  }

  var filasHistorial = [];
  var totalComisiones = 0;
  var totalNeto = 0;
  var totalEquivalenteBs = 0;

  for (var k = 0; k < itemsArray.length; k++) {
    var it = itemsArray[k];
    var comision = it.comision;
    var netoPunto = it.punto;

    if (comision <= 0 && (it.c1Activa || it.c2Activa)) {
      if (it.c1Activa) {
        var t1 = it.c1Pct / 100;
        var a1 = netoPunto;
        netoPunto = _r2(netoPunto * (1 - t1));
        comision = _r2(comision + (a1 - netoPunto));
      }
      if (it.c2Activa) {
        var t2 = it.c2Pct / 100;
        var a2 = netoPunto;
        netoPunto = _r2(netoPunto * (1 - t2));
        comision = _r2(comision + (a2 - netoPunto));
      }
    } else if (comision > 0) {
      netoPunto = _r2(it.punto - comision);
    }

    var totalCuenta = _r2(netoPunto + it.pagoMovil);
    actualizarSaldoEnHojaSaldos(sheetSaldos, it.cuenta, totalCuenta, true);

    var tasaItem = it.moneda === "USDT" ? tasaUSDT : (it.moneda === "USD" ? tasaBCV : 1.0);
    var equivBsItem = (it.moneda === "BS") ? (it.punto + it.pagoMovil) : _r2((it.punto + it.pagoMovil) * tasaItem);
    totalEquivalenteBs = _r2(totalEquivalenteBs + equivBsItem);

    if (it.punto > 0) {
      var idTxPos = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
      var montoBsPos = (it.moneda === "BS") ? netoPunto : _r2(netoPunto * tasaItem);
      filasHistorial.push([
        idTxPos, fechaCierre, "CIERRE_POS", "Cierre Jornada", it.cuenta,
        netoPunto, it.moneda, montoBsPos, comision,
        "CIERRE POS - " + it.cuenta + " | Bruto: " + it.punto.toFixed(2) + ", Com: " + comision.toFixed(2) + ", Neto: " + netoPunto.toFixed(2) + marcaIdemp,
        tasaBCV, tasaUSDT,
        "VENTAS",
        "S", "ACUMULADO", idCierre,
        tasaBCV, "BCV", montoBsPos
      ]);
    }

    if (it.pagoMovil > 0) {
      var idTxPm = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
      var equivPm = (it.moneda === "BS") ? it.pagoMovil : _r2(it.pagoMovil * tasaItem);
      filasHistorial.push([
        idTxPm, fechaCierre, "CIERRE_PAGO_MOVIL", "Cierre Jornada", it.cuenta,
        it.pagoMovil, it.moneda, equivPm, 0,
        "CIERRE PAGO MÓVIL - " + it.cuenta + " | Monto: " + it.pagoMovil.toFixed(2) + marcaIdemp,
        tasaBCV, tasaUSDT, "VENTAS",
        "S", "ACUMULADO", idCierre,
        tasaBCV, "BCV", equivPm
      ]);
    }

    totalNeto = _r2(totalNeto + totalCuenta);
    totalComisiones = _r2(totalComisiones + comision);
  }

  var lastHRow = sheetHistorial.getLastRow();
  var targetRow = lastHRow === 0 ? 1 : lastHRow + 1;
  sheetHistorial.getRange(targetRow, 1, filasHistorial.length, filasHistorial[0].length).setValues(filasHistorial);

  var fechaHoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  var ventaTotal = _r2(limpiarNumero(payload.ventaTotal !== undefined ? payload.ventaTotal : (payload.ventaEsperadaBs || payload.ventaTotalBs || 0)));
  var distribuido = _r2(limpiarNumero(payload.distribuido !== undefined ? payload.distribuido : totalNeto));
  var comisiones = _r2(limpiarNumero(payload.comisiones !== undefined ? payload.comisiones : totalComisiones));
  var gastos = _r2(limpiarNumero(payload.gastos || 0));
  var prestamos = _r2(limpiarNumero(payload.prestamos || 0));

  // === PROCESAR GASTOS Y PRÉSTAMOS DESDE EL CIERRE ===
  if (payload.gastosVenta && Array.isArray(payload.gastosVenta)) {
    var sheetTrab = ss.getSheetByName("NOMINA_PERSONAL");
    var dataT = sheetTrab ? sheetTrab.getDataRange().getValues() : [];

    for (var g = 0; g < payload.gastosVenta.length; g++) {
      var gasto = payload.gastosVenta[g];
      var montoGasto = limpiarNumero(gasto.monto || 0);
      if (montoGasto <= 0) continue;

        var cuentaGasto = gasto.cuenta || "Caja Efectivo Bs";
        var catGasto = gasto.categoria || "OPERATIVO";
        var origenF = gasto.afectaCuadre ? "VENTA_DIA" : "ACUMULADO";
        var idTxGasto = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);

        // CANDADO DE SEGURIDAD: Si el nombre es un número o dice "Gastos", lo mandamos a Caja Efectivo Bs.
        if (!isNaN(cuentaGasto) || cuentaGasto.toString().toUpperCase().includes("GASTO") || cuentaGasto.toString().trim() === "") {
            cuentaGasto = "Caja Efectivo Bs";
        }
      
      var conGasto = gasto.concepto || "Gasto del cierre";
      if (catGasto === "PRESTAMO_TRABAJADOR" && gasto.cedula) {
         conGasto += " · (V-" + gasto.cedula + ")";
      }

      // 1. Guardar en HISTORIAL
      sheetHistorial.appendRow([
        idTxGasto, fechaCierre, "EGRESO", cuentaGasto, catGasto,
        montoGasto, "BS", montoGasto, 0, conGasto,
        tasaBCV, tasaUSDT, catGasto, "N", origenF, idCierre,
        tasaBCV, "BCV", montoGasto
      ]);

      // 2. Restar el saldo de la cuenta
      actualizarSaldoEnHojaSaldos(sheetSaldos, cuentaGasto, montoGasto, false);

      // 3. Si es préstamo, sumar deuda
      if (catGasto === "PRESTAMO_TRABAJADOR" && gasto.cedula) {
        var cedulaClean = gasto.cedula.toString().replace(/[^0-9]/g, "");
        var montoUSD = tasaBCV > 0 ? _r2(montoGasto / tasaBCV) : 0;

        for (var t = 1; t < dataT.length; t++) {
          var cedFila = (dataT[t][2] || dataT[t][0] || "").toString().replace(/[^0-9]/g, "");
          if (cedFila === cedulaClean) {
            var deudaActual = limpiarNumero(dataT[t][9] || 0);
            var nuevaDeuda = _r2(deudaActual + montoUSD);
            sheetTrab.getRange(t + 1, 10).setValue(nuevaDeuda);
            break;
          }
        }
      }
    }
  }
  // === FIN GASTOS Y PRÉSTAMOS ===

// CANDADO DIRECTOR TÉCNICO: Respetar la verdad absoluta de Flutter
var descuadreFlutter = _r2(limpiarNumero(payload.descuadreBs !== undefined ? payload.descuadreBs : (payload.descuadre || 0)));

// Tolerancia estricta: Si está entre 0.01 y 50.00 Bs, se asume Cuadre Perfecto (0)
if (Math.abs(descuadreFlutter) <= 50.00) {
  descuadreFlutter = 0.00; 
}

var descuadreBs = descuadreFlutter;
var estadoCierre = descuadreBs < 0 ? "FALTANTE" : "CERRADO";

  if (sheetCierres) {
    var totalCobradoUSD = tasaBCV > 0 ? _r2(totalEquivalenteBs / tasaBCV) : 0;
    sheetCierres.appendRow([
      idCierre, fechaCierre,
      _r2(limpiarNumero(payload.montoVentaUSD || payload.ventaTotalUsd || 0)),
      ventaTotal,
      _r2(limpiarNumero(payload.ventaUSDT || 0)),
      totalEquivalenteBs,
      totalCobradoUSD,
      descuadreBs,
      estadoCierre,
      (payload.observacion || "") + marcaIdemp,
      tasaBCV, tasaUSDT
    ]);
  }

  // ===== FALTANTE / SOBRANTE AUTOMÁTICO (CORREGIDO - NO AFECTA SALDOS) =====
  if (Math.abs(descuadreBs) > 50.00) {
    var esFaltante = descuadreBs < 0;
    var montoAuto = Math.abs(descuadreBs);
    
    // Nombres para la Auditoría Forense
    var cuentaAuditoria = "SISTEMA_AUDITORIA";
    var tipoOperacionAudit = "OBSERVACION";
    var categoriaAudit = esFaltante ? "FALTANTE_CIERRE" : "SOBRANTE_CIERRE";
    
    var observacion = (payload.observacion || "").toString().trim();
    if (observacion === "") observacion = esFaltante ? "Faltante no justificado" : "Sobrante no justificado";

    var idTxAuto = "TX-AUDIT-" + Math.floor(Math.random() * 900000000 + 100000000);
    var conceptoAuto = "AUDITORÍA: " + categoriaAudit.replace("_", " ") + " de " + montoAuto.toFixed(2) + " Bs (Cierre " + idCierre + ") | Motivo: " + observacion + " | NO AFECTA SALDO";

    // Registro forense con monto 0 para NO alterar SALDOS
    sheetHistorial.appendRow([
      idTxAuto, fechaCierre, tipoOperacionAudit, cuentaAuditoria, "AJUSTE_CIERRE",
      0, "BS", 0, 0, 
      conceptoAuto,
      tasaBCV, tasaUSDT, categoriaAudit, "N", "ACUMULADO", idCierre,
      tasaBCV, "BCV", 0
    ]);
  }

  try {
    guardarDiferenciaCambiaria(idCierre, fechaHoy, totalEquivalenteBs);
  } catch (e) {}

  return {
    status: "SUCCESS", exito: true, mensaje: "Cierre procesado correctamente",
    idCierre: idCierre, filas: filasHistorial.length,
    totalNeto: totalNeto, totalComisiones: totalComisiones
  };
}
// ============================================================================
// 7. RESTO DE FUNCIONES
// ============================================================================

function actualizarSaldoEnHojaSaldos(param1, param2, param3, param4) {
  var sheetSaldos, cuentaId, delta;

  if (typeof param1 === "object" && param1 !== null && typeof param1.getName === "function") {
    sheetSaldos = param1;
    cuentaId = param2;
    var monto = _r2(limpiarNumero(param3 || 0));
    var esSuma = param4 !== false;
    delta = esSuma ? monto : -monto;
  } else {
    var ss = obtenerSpreadsheet();
    sheetSaldos = ss.getSheetByName("SALDOS");
    cuentaId = param1;
    delta = _r2(limpiarNumero(param2 || 0));
  }

  if (!sheetSaldos) {
    var ss = obtenerSpreadsheet();
    sheetSaldos = ss.getSheetByName("SALDOS");
  }
  if (!sheetSaldos) throw new Error("Hoja SALDOS no encontrada");

  cuentaId = (cuentaId || "").toString().trim();
  if (!cuentaId) throw new Error("Nombre de cuenta inválido");

  var lastRow = sheetSaldos.getLastRow();
  var data = lastRow >= 2 ? sheetSaldos.getRange(2, 1, lastRow - 1, 2).getValues() : [];
  var targetRow = -1;
  var saldoActual = 0;
  var keyCleanBuscada = cuentaId.toUpperCase().replace(/[_ ]/g, "");

  for (var i = 0; i < data.length; i++) {
    var ctaFila = data[i][0] ? data[i][0].toString().trim() : "";
    var keyCleanFila = ctaFila.toUpperCase().replace(/[_ ]/g, "");
    if (keyCleanFila === keyCleanBuscada) {
      targetRow = i + 2;
      saldoActual = _r2(limpiarNumero(data[i][1]));
      break;
    }
  }

  var nuevoSaldo = _r2(saldoActual + delta);

  if (targetRow !== -1) {
    sheetSaldos.getRange(targetRow, 2).setValue(nuevoSaldo);
  } else {
    // CANDADO DE SEGURIDAD: Si la cuenta no existe, lanza error y NO la crea.
    throw new Error("La cuenta '" + cuentaId + "' no existe en la hoja SALDOS. Operación abortada para no crear fantasmas.");
  }

  return nuevoSaldo;
}

function _obtenerCuentasDeMovimiento(mov) {
  var tipo = (mov.tipo || "").toUpperCase();
  var deltas = [];

  if (tipo.indexOf("COMPRA_DIVISA") === 0) {
    var origen = mov.origen;
    var destino = mov.destino;
    var montoOrig = _r2(mov.monto);
    var tasa = _r2(mov.tasaUSD || mov.tasa || 0);

    var montoDivisa = 0;
    var matchDiv = (mov.concepto || "").match(/Compra\s+([\d.,]+)/i) || (mov.concepto || "").match(/([\d.,]+)\s+([A-Z]+)\s+a\s+tasa/i);
    if (matchDiv) {
      montoDivisa = _r2(limpiarNumero(matchDiv[1]));
    } else if (tasa > 0) {
      montoDivisa = _r2(montoOrig / tasa);
    }

    if (origen) deltas.push({ cuenta: origen, delta: -montoOrig });
    if (destino && montoDivisa > 0) deltas.push({ cuenta: destino, delta: +montoDivisa });
    return deltas;
  }

  if (tipo.indexOf("CIERRE_POS") === 0 || tipo.indexOf("CIERRE_PAGO_MOVIL") === 0 || tipo.indexOf("CIERRE") === 0) {
    if (mov.destino) {
      deltas.push({ cuenta: mov.destino, delta: +_r2(mov.monto) });
    }
    return deltas;
  }

  if (tipo.indexOf("GASTO") === 0 || tipo.indexOf("EGRESO") === 0 || tipo.indexOf("CARGO") === 0 || tipo.indexOf("FALTANTE") === 0 || tipo.indexOf("PAGO_NOMINA") === 0 || tipo.indexOf("LIQUIDACION") === 0 || tipo.indexOf("PRESTAMO") === 0) {
    var montoTotal = _r2(mov.monto);
    if (mov.origen && mov.origen !== "VARIAS" && mov.origen !== "Gastos Bancarios") {
      deltas.push({ cuenta: mov.origen, delta: -montoTotal });
    }
    if (tipo.indexOf("GASTO") === 0 && mov.origen === "Gastos Bancarios") {
      deltas.push({ cuenta: "Gastos Bancarios", delta: +montoTotal });
    }
    return deltas;
  }

  if (tipo.indexOf("INGRESO") === 0 || tipo.indexOf("SOBRANTE") === 0) {
    if (mov.destino && mov.destino !== "VARIAS") {
      deltas.push({ cuenta: mov.destino, delta: +_r2(mov.monto) });
    }
    return deltas;
  }

  if (tipo.indexOf("TRASPASO") === 0) {
    var matchE = (mov.concepto || "").match(/Enviado:\s*([\d.,]+)/i);
    var matchR = (mov.concepto || "").match(/Recibido:\s*([\d.,]+)/i);
    var matchC = (mov.concepto || "").match(/Com:\s*([\d.,]+)/i);

    var enviado = matchE ? _r2(limpiarNumero(matchE[1])) : _r2(mov.monto);
    var recibido = matchR ? _r2(limpiarNumero(matchR[1])) : _r2(mov.montoNeto > 0 ? mov.montoNeto : mov.monto);
    var comision = matchC ? _r2(limpiarNumero(matchC[1])) : _r2(mov.comision || 0);

    if (mov.origen) deltas.push({ cuenta: mov.origen, delta: -_r2(enviado + comision) });
    if (mov.destino) deltas.push({ cuenta: mov.destino, delta: +recibido });
    return deltas;
  }

  return deltas;
}

function auditarIntegridadSaldos(dryRun) {
  if (dryRun === undefined) dryRun = true;

  var ss = obtenerSpreadsheet();
  var sheetSaldos = ss.getSheetByName("SALDOS");
  var sheetHist = ss.getSheetByName("HISTORIAL");

  if (!sheetSaldos || !sheetHist) {
    return { status: "ERROR", mensaje: "Faltan pestañas SALDOS o HISTORIAL" };
  }

  var saldosSistema = {};
  var lastS = sheetSaldos.getLastRow();
  if (lastS >= 2) {
    var dataS = sheetSaldos.getRange(2, 1, lastS - 1, 2).getValues();
    for (var i = 0; i < dataS.length; i++) {
      var cta = dataS[i][0] ? dataS[i][0].toString().trim() : "";
      if (cta) saldosSistema[cta] = _r2(limpiarNumero(dataS[i][1]));
    }
  }

  var saldosTeoricos = {};
  for (var c in saldosSistema) {
    saldosTeoricos[c] = 0;
  }

  var lastH = sheetHist.getLastRow();
  if (lastH >= 2) {
    var dataH = sheetHist.getRange(2, 1, lastH - 1, 16).getValues();
    for (var j = 0; j < dataH.length; j++) {
      var row = dataH[j];
      var idTx = row[0] ? row[0].toString().trim().toUpperCase() : "";
      if (idTx.indexOf("TX-") !== 0) continue;

      var tipo = row[2] ? row[2].toString().toUpperCase() : "";
      var origen = row[3] ? row[3].toString().trim() : "";
      var destino = row[4] ? row[4].toString().trim() : "";
      var monto = _r2(limpiarNumero(row[5]));
      var moneda = row[6] ? row[6].toString().toUpperCase().trim() : "BS";
      var montoBs = _r2(limpiarNumero(row[7]));
      var comision = _r2(limpiarNumero(row[8]));
      var concepto = row[9] ? row[9].toString() : "";
      var tasa = _r2(limpiarNumero(row[10]));

      var mov = {
        tipo: tipo,
        origen: origen,
        destino: destino,
        monto: monto,
        moneda: moneda,
        montoNeto: montoBs,
        comision: comision,
        concepto: concepto,
        tasa: tasa,
        tasaUSD: tasa,
        tasaUSDT: _r2(limpiarNumero(row[11]))
      };

      var deltas = _obtenerCuentasDeMovimiento(mov);
      for (var k = 0; k < deltas.length; k++) {
        var itemDelta = deltas[k];
        var ctaKey = itemDelta.cuenta;
        if (!ctaKey) continue;

        var ctaEncontrada = null;
        var keyCleanBuscada = ctaKey.toUpperCase().replace(/[_ ]/g, "");
        for (var cNombre in saldosTeoricos) {
          if (cNombre.toUpperCase().replace(/[_ ]/g, "") === keyCleanBuscada) {
            ctaEncontrada = cNombre;
            break;
          }
        }

        if (!ctaEncontrada) {
          ctaEncontrada = ctaKey;
          saldosTeoricos[ctaEncontrada] = 0;
        }

        saldosTeoricos[ctaEncontrada] = _r2(saldosTeoricos[ctaEncontrada] + itemDelta.delta);
      }
    }
  }

  var discrepancias = [];
  var todasCuentasMap = {};
  for (var c1 in saldosSistema) todasCuentasMap[c1] = true;
  for (var c2 in saldosTeoricos) todasCuentasMap[c2] = true;

  for (var ctaNombre in todasCuentasMap) {
    var sSis = saldosSistema[ctaNombre] !== undefined ? saldosSistema[ctaNombre] : 0;
    var sTeor = saldosTeoricos[ctaNombre] !== undefined ? _r2(saldosTeoricos[ctaNombre]) : 0;
    var diff = _r2(sSis - sTeor);

    if (Math.abs(diff) > 0.01) {
      discrepancias.push({
        cuenta: ctaNombre,
        saldoSistema: sSis,
        saldoTeorico: sTeor,
        diferencia: diff
      });
    }
  }

  var reporte = {
    status: discrepancias.length === 0 ? "SUCCESS" : "ALERTA_DISCREPANCIA",
    dryRun: true,
    discrepanciasCount: discrepancias.length,
    discrepancias: discrepancias,
    mensaje: discrepancias.length === 0
      ? "Auditoría de integridad de saldos: 0 discrepancias detectadas. Saldos 100% íntegros."
      : "ALERTA: Se detectaron " + discrepancias.length + " discrepancia(s) entre HISTORIAL y SALDOS. Modo dryRun=true (sin modificaciones realizadas)."
  };

  Logger.log(JSON.stringify(reporte));
  return reporte;
}

function actualizarSaldosYTasas(payload) {
  var ss = obtenerSpreadsheet();
  var resultado = { status: "SUCCESS", actualizados: { tasas: 0, saldos: 0 } };
  var key = (payload.idempotenciaKey || "").toString().trim();

  // === IDEMPOTENCIA DE CONCILIACIÓN (B21) ===
  if (key !== "") {
    var prev = _conciliacionYaProcesada(key);
    if (prev) {
      return {
        status: "SUCCESS", exito: true, duplicado: true,
        autoAjustados: [], incidentes: [],
        mensaje: "Conciliación ya procesada (" + prev.accion + ")",
        previo: prev
      };
    }
  }

  // === PASO 1: Detectar y clasificar diferencias ===
  var autoAjustables = [];
  var incidentes = [];
  var TOLERANCIA_DETECCION = 0.01;

  if (payload.saldos && typeof payload.saldos === "object") {
    var sheetSaldos = ss.getSheetByName("SALDOS");
    if (!sheetSaldos) return { status: "ERROR", mensaje: "No existe SALDOS" };

    var dataS = sheetSaldos.getDataRange().getValues();
    var monedas = payload.monedas || {};
    var tasaUSD = limpiarNumero(payload.tasaUSD || 0);
    var tasaUSDT = limpiarNumero(payload.tasaUSDT || 0);
    var diferenciasRaw = [];

    for (var nombreCuenta in payload.saldos) {
      var montoNuevo = limpiarNumero(payload.saldos[nombreCuenta]);
      var montoActual = null;
      for (var j = 1; j < dataS.length; j++) {
        var ctaFila = dataS[j][0] ? dataS[j][0].toString().trim() : "";
        if (ctaFila.toUpperCase() === nombreCuenta.toString().trim().toUpperCase()) {
          montoActual = limpiarNumero(dataS[j][1]);
          break;
        }
      }
      
      // B20: BLINDAJE — cuenta inexistente → ERROR explícito. No se crea.
      if (montoActual === null) {
        return {
          status: "ERROR",
          mensaje: "Cuenta inexistente en SALDOS: '" + nombreCuenta +
            "'. El modal de conciliación no crea cuentas nuevas."
        };
      }
      
      var dif = montoNuevo - montoActual;
      if (Math.abs(dif) > TOLERANCIA_DETECCION) {
        diferenciasRaw.push({
          cuenta: nombreCuenta, enSistema: montoActual,
          enReal: montoNuevo, diferencia: dif
        });
      }
    }
    
    var clasif = _clasificarDiferencias(diferenciasRaw, monedas, tasaUSD, tasaUSDT);
    autoAjustables = clasif.autoAjustables;
    incidentes = clasif.incidentes;
  }

  // === PASO 2: Decisión transaccional (#3) ===
  if (incidentes.length > 0) {
    for (var k = 0; k < incidentes.length; k++) {
      _registrarIncidenteAUDIT(incidentes[k], key);
    }
    return {
      status: "DESCUADRE",
      mensaje: "Hay " + incidentes.length + " cuenta(s) fuera de umbral. " +
               "No se auto-ajustó ninguna. Resuelve los incidentes primero.",
      diferencias: incidentes,
      autoAjustados: [],
      incidentesCount: incidentes.length,
      autoAjustablesCount: autoAjustables.length
    };
  }

  // === PASO 3: Aplicar auto-ajustes (#4 simétrico) ===
  var autoAjustesAplicados = [];
  var tasaUSD = limpiarNumero(payload.tasaUSD || 0);
  var tasaUSDT = limpiarNumero(payload.tasaUSDT || 0);
  
  if (autoAjustables.length > 0) {
    var sheetHistorial = ss.getSheetByName("HISTORIAL");
    if (!sheetHistorial) return { status: "ERROR", mensaje: "No existe HISTORIAL" };
    var fechaTx = new Date();
    
    for (var a = 0; a < autoAjustables.length; a++) {
      var aut = autoAjustables[a];
      var idTxAjuste = "TX-AJ-" + Math.floor(Math.random() * 900000000 + 100000000);
      var tipoOp = aut.diferencia < 0 ? "EGRESO" : "INGRESO";
      var montoAbs = Math.abs(aut.diferencia);
      var montoBsEq = montoAbs * (aut.moneda === "$" ? tasaUSD : aut.moneda === "₮" ? tasaUSDT : 1);
      
      sheetHistorial.appendRow([
        idTxAjuste, fechaTx, tipoOp, aut.cuenta, "AJUSTE_CONCILIACION",
        montoAbs, aut.moneda, montoAbs, 0,
        "Auto-ajuste conciliación: diff " + aut.diferencia.toFixed(2) + " " +
          aut.moneda + " (umbral " + aut.umbralEfectivoBs.toFixed(2) + " Bs)",
        tasaUSD, tasaUSDT, "AJUSTE_CONCILIACION", "N", "ACUMULADO", "",
        tasaUSD, "BCV", montoBsEq,
        key + "_" + aut.cuenta
      ]);
      
      _registrarAutoAjusteAUDIT(aut, key, idTxAjuste);
      autoAjustesAplicados.push({
        cuenta: aut.cuenta, diferencia: aut.diferencia,
        moneda: aut.moneda, idTx: idTxAjuste, tipoOperacion: tipoOp
      });
    }
  }

  // === PASO 4: Aplicar saldos ===
  if (payload.saldos && typeof payload.saldos === "object") {
    var sheetSaldos2 = ss.getSheetByName("SALDOS");
    var dataS2 = sheetSaldos2.getDataRange().getValues();
    for (var nombreCuenta2 in payload.saldos) {
      var montoNuevo2 = limpiarNumero(payload.saldos[nombreCuenta2]);
      for (var j2 = 1; j2 < dataS2.length; j2++) {
        var ctaFila2 = dataS2[j2][0] ? dataS2[j2][0].toString().trim() : "";
        if (ctaFila2.toUpperCase() === nombreCuenta2.toString().trim().toUpperCase()) {
          sheetSaldos2.getRange(j2 + 1, 2).setValue(montoNuevo2);
          resultado.actualizados.saldos++;
          break;
        }
      }
    }
  }

  // === PASO 5: Guardar tasas ===
  if (payload.tasaUSD || payload.tasaUSDT || payload.tasaEUR || payload.tasaUSDTParalelo || payload.BCV || payload.USDT) {
    var resTasas = actualizarTasas(payload);
    if (resTasas.status === "SUCCESS") {
      resultado.actualizados.tasas = resTasas.actualizados || 1;
    }
  }

  return {
    status: "SUCCESS", exito: true,
    actualizados: resultado.actualizados,
    autoAjustados: autoAjustesAplicados,
    incidentes: [],
    totalAjustes: autoAjustesAplicados.length,
    mensaje: autoAjustesAplicados.length > 0
      ? "Se aplicaron " + autoAjustesAplicados.length + " auto-ajuste(s)."
      : "Saldos y tasas actualizados."
  };
}

function buscarGastos(params) {
  var res = obtenerConsultasConFecha(params);
  if (res.status === "SUCCESS") {
    return { status: "SUCCESS", gastos: res.gastos, totales: res.totales, resumenPorCategoria: res.resumenPorCategoria };
  }
  return res;
}

function registrarOperacion(payload) {
  Logger.log("📦 PAYLOAD RECIBIDO DE FLUTTER: " + JSON.stringify(payload));
  var tasasReales = _resolverTasas(payload);
  var tasaUSD = tasasReales.tasaUSD;
  var tasaUSDT = tasasReales.tasaUSDT;
  var ss = obtenerSpreadsheet();
  var sheetHistorial = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  if (!sheetHistorial) return { status: "ERROR", mensaje: "Falta HISTORIAL" };
  if (!sheetSaldos) return { status: "ERROR", mensaje: "Falta SALDOS" };

  // === IDEMPOTENCIA ===
  var idempotenciaKey = payload.idempotenciaKey || "";
  if (idempotenciaKey !== "") {
    var histCheck = sheetHistorial.getDataRange().getValues();
    for (var hi = 1; hi < histCheck.length; hi++) {
      var conceptoFila = histCheck[hi][9] ? histCheck[hi][9].toString() : "";
      var sufijoKey = "IDEMP:" + idempotenciaKey;
      if (conceptoFila.indexOf(sufijoKey) !== -1) {
        return {
          status: "SUCCESS", exito: true,
          idTx: histCheck[hi][0].toString(),
          mensaje: "Operación ya registrada (idempotencia)",
          duplicado: true
        };
      }
    }
  }

  var idTx = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
  var montoTotal = limpiarNumero(payload.montoBsPagado || payload.montoBsCalculado || 0);
  var comisionBs = limpiarNumero(payload.comisionBs || 0);
  var cuentaSalida = payload.cuentaSalida || "Caja Efectivo Bs";
  var concepto = payload.concepto || payload.categoria || "Gasto";
  var categoria = payload.categoria || "OPERATIVO";
  var tipoOperacion = payload.tipoOperacion || "EGRESO";
  var origenFondos = (payload.origenFondos || "ACUMULADO").toString().toUpperCase();
  var parteDelCierre = payload.parteDelCierre === true ? "S" : "N";
  var noAfectaSaldo = payload.noAfectaSaldo === true;

  var esVarias = (cuentaSalida || "").toString().toUpperCase() === "VARIAS";
  var tieneDesglose = (payload.cuentasDesglose && payload.cuentasDesglose.length > 0);
  if (esVarias && !tieneDesglose) {
    return { status: "ERROR", mensaje: "La cuenta 'VARIAS' requiere un desglose (cuentasDesglose). Operación abortada para evitar cuenta fantasma." };
  }

  if (montoTotal <= 0) return { status: "ERROR", mensaje: "Monto inválido." };

  // === VALIDACIÓN ESTRICTA DE TRABAJADOR ===
  var esPrestamoTrabajador = (categoria === "PRESTAMO_TRABAJADOR");
  var filaTrabajadorIndex = -1;
  var montoUSD = 0;
  var sheetTrab = ss.getSheetByName("NOMINA_PERSONAL");
  var dataT = [];

  if (esPrestamoTrabajador) {
    if (!payload.cedula || payload.cedula.toString().trim() === "") {
      return { status: "ERROR", mensaje: "Falta la cédula del trabajador. No se registró nada." };
    }
    var cedulaClean = payload.cedula.toString().replace(/[^0-9]/g, "");
    if (cedulaClean === "") {
      return { status: "ERROR", mensaje: "Cédula inválida. Debe contener números. No se registró nada." };
    }
    if (!sheetTrab) return { status: "ERROR", mensaje: "No existe hoja NOMINA_PERSONAL." };

    dataT = sheetTrab.getDataRange().getValues();
    for (var ti = 1; ti < dataT.length; ti++) {
      var cedFila = (dataT[ti][2] || dataT[ti][0] || "").toString().replace(/[^0-9]/g, "");
      if (cedFila === cedulaClean) {
        filaTrabajadorIndex = ti;
        break;
      }
    }
    if (filaTrabajadorIndex === -1) {
      return { status: "ERROR", mensaje: "Trabajador no encontrado con cédula " + cedulaClean + ". No se registró nada." };
    }
    montoUSD = tasaUSD > 0 ? montoTotal / tasaUSD : 0;
  }

  var fechaTx = new Date();
  if (payload.fechaOperacion && payload.fechaOperacion.toString().trim() !== "") {
    try {
      var fechaParseada = new Date(payload.fechaOperacion + "T12:00:00");
      if (!isNaN(fechaParseada.getTime())) fechaTx = fechaParseada;
    } catch (e) {}
  }

  var fechaOpStr = Utilities.formatDate(fechaTx, "America/Caracas", "yyyy-MM-dd");
  var tasaRefBcv = obtenerTasa(fechaOpStr, "BCV");
  var tasaRefUsdt = obtenerTasa(fechaOpStr, "USDT");
  if (tasaUSD <= 0) tasaUSD = tasaRefBcv;
  if (tasaUSDT <= 0) tasaUSDT = tasaRefUsdt;

  var destinoReal = payload.proveedor || payload.tercero || categoria;
  if (destinoReal === "VARIAS") destinoReal = "";
  if (noAfectaSaldo) {
    concepto = concepto + " | [INFORMATIVO - no afecta saldo]";
  }

  // === PROCESAMIENTO Y GUARDADO EN MONEDA NATIVA ===
  if (tieneDesglose) {
    for (var k = 0; k < payload.cuentasDesglose.length; k++) {
      var it = payload.cuentasDesglose[k];
      var ctaD = (it.cuenta || "Caja Efectivo Bs").toString().trim();
      if (ctaD.toUpperCase() === "VARIAS") {
        return { status: "ERROR", mensaje: "El desglose contiene la cuenta 'VARIAS'. Debe especificar una cuenta real." };
      }

      var montoNat = _r2(limpiarNumero(it.monto || 0));
      var monedaNat = (it.moneda || monedaDeCuenta(ctaD) || "BS").toString().toUpperCase();
      if (montoNat <= 0) continue;

      var tasaAplicada = monedaNat === "USDT" ? tasaUSDT : (monedaNat === "USD" ? tasaUSD : 1);
      var comNativa = 0;
      if (k === 0 && comisionBs > 0) {
        comNativa = tasaAplicada > 0 ? _r2(comisionBs / tasaAplicada) : _r2(comisionBs);
      }

      var requeridoNativo = _r2(montoNat + comNativa);

      if (!noAfectaSaldo) {
        var saldoD = obtenerSaldoCuenta(sheetSaldos, ctaD);
        if (saldoD < requeridoNativo) {
          origenFondos = "VENTA_DIA";
          if (saldoD > 0) {
            actualizarSaldoEnHojaSaldos(sheetSaldos, ctaD, saldoD, false);
          }
        } else {
          actualizarSaldoEnHojaSaldos(sheetSaldos, ctaD, requeridoNativo, false);
        }
      }

      var idTxPart = k === 0 ? idTx : "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
      var comBsPart = k === 0 ? _r2(comisionBs) : 0;
      var montoBsEqPart = (monedaNat === "BS") ? montoNat : _r2(montoNat * tasaAplicada);
      var fuentePart = monedaNat === "USDT" ? "USDT" : "BCV";

      sheetHistorial.appendRow([
        idTxPart, fechaTx, tipoOperacion, ctaD, destinoReal,
        montoNat, monedaNat, montoBsEqPart, comBsPart,
        concepto,
        tasaUSD, tasaUSDT, categoria, parteDelCierre, origenFondos, "",
        tasaAplicada, fuentePart, montoBsEqPart
      ]);
    }
  } else {
    var monedaCuenta = monedaDeCuenta(cuentaSalida);
    var tasaAplicada = monedaCuenta === "USDT" ? tasaUSDT : (monedaCuenta === "USD" ? tasaUSD : 1);
    var fuenteFinalOp = monedaCuenta === "USDT" ? "USDT" : "BCV";

    var montoDivisaPayload = limpiarNumero(payload.montoDivisa || payload.montoOriginal || 0);
    var montoNativo = _r2(montoTotal);
    if (monedaCuenta === "USDT" || monedaCuenta === "USD") {
      if (montoDivisaPayload > 0) {
        montoNativo = _r2(montoDivisaPayload);
      } else if ((payload.moneda || "").toString().toUpperCase() === monedaCuenta && limpiarNumero(payload.monto || 0) > 0) {
        montoNativo = _r2(limpiarNumero(payload.monto));
      } else if (tasaAplicada > 0) {
        montoNativo = _r2(montoTotal / tasaAplicada);
      }
    }

    var comNativa = (comisionBs > 0 && tasaAplicada > 0) ? _r2(comisionBs / tasaAplicada) : _r2(comisionBs);
    var requeridoNativo = _r2(montoNativo + comNativa);

    if (!noAfectaSaldo) {
      var saldoDisponible = obtenerSaldoCuenta(sheetSaldos, cuentaSalida);
      if (saldoDisponible < requeridoNativo) {
        origenFondos = "VENTA_DIA";
        if (saldoDisponible > 0) {
          actualizarSaldoEnHojaSaldos(sheetSaldos, cuentaSalida, saldoDisponible, false);
        }
      } else {
        actualizarSaldoEnHojaSaldos(sheetSaldos, cuentaSalida, requeridoNativo, false);
      }
    }

    var montoBsNeto = _r2(montoTotal - comisionBs);
    sheetHistorial.appendRow([
      idTx, fechaTx, tipoOperacion, cuentaSalida, destinoReal,
      montoNativo, monedaCuenta, montoBsNeto, _r2(comisionBs),
      concepto,
      tasaUSD, tasaUSDT, categoria, parteDelCierre, origenFondos, "",
      tasaAplicada, fuenteFinalOp, _r2(montoTotal)
    ]);
  }

  if (payload.idPendiente && payload.idPendiente.toString().trim() !== "") {
    try {
      marcarPendientePagado({
        id: payload.idPendiente.toString().trim(),
        idTxPago: idTx
      });
    } catch (ePend) {
      Logger.log("Error marcando pendiente pagado: " + ePend);
    }
  }

  if (esPrestamoTrabajador && filaTrabajadorIndex !== -1) {
    var deudaActual = limpiarNumero(dataT[filaTrabajadorIndex][9] || 0);
    var nuevaDeuda = _r2(deudaActual + montoUSD);
    sheetTrab.getRange(filaTrabajadorIndex + 1, 10).setValue(nuevaDeuda);

    return {
      status: "SUCCESS", exito: true, idTx: idTx,
      mensaje: "Préstamo registrado. Deuda nueva: $" + nuevaDeuda.toFixed(2),
      deudaNueva: nuevaDeuda,
      montoUSD: montoUSD
    };
  }

  return { status: "SUCCESS", exito: true, idTx: idTx, mensaje: "Egreso registrado correctamente" };
}

function registrarCompraDivisa(payload) {
  var ss = obtenerSpreadsheet();
  var sheetHistorial = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  if (!sheetHistorial || !sheetSaldos) return { status: "ERROR", mensaje: "Faltan pestañas" };

  var cuentaOrigenNombre = (payload.cuentaOrigen || payload.origen || "Caja Efectivo Bs").toString().trim();
  var cuentaDestinoNombre = (payload.cuentaDestino || payload.destino || "Binance Pay").toString().trim();

  var origen = buscarCuenta(cuentaOrigenNombre);
  var destino = buscarCuenta(cuentaDestinoNombre);

  var tasa = _r2(limpiarNumero(payload.tasaUsada !== undefined ? payload.tasaUsada : (payload.tasa || 0)));
  var montoDivisa = _r2(limpiarNumero(payload.montoDivisa || payload.monto || 0));
  var montoBs = _r2(limpiarNumero(payload.montoBs || 0));

  if (montoBs <= 0 && montoDivisa > 0 && tasa > 0) {
    montoBs = _r2(montoDivisa * tasa);
  }

  if (tasa <= 0) {
    return { status: "ERROR", mensaje: "Tasa debe ser mayor a 0." };
  }
  if (montoDivisa <= 0 || montoBs <= 0) {
    return { status: "ERROR", mensaje: "Montos inválidos." };
  }
  if (origen.moneda === destino.moneda) {
    return { status: "ERROR", mensaje: "Las cuentas origen y destino deben tener monedas distintas (compra de divisa rechazada)." };
  }
  if (Math.abs(_r2(montoDivisa * tasa) - _r2(montoBs)) > 0.01) {
    return { status: "ERROR", mensaje: "Conservación de monto ±0.01 violada: " + montoDivisa + " * " + tasa + " != " + montoBs };
  }

  // === IDEMPOTENCIA ===
  var idempotenciaKey = (payload.idempotenciaKey || "").toString().trim();
  if (idempotenciaKey !== "") {
    var histCheck = sheetHistorial.getDataRange().getValues();
    var inicioBusqueda = histCheck.length > 100 ? histCheck.length - 100 : 1;
    for (var hi = inicioBusqueda; hi < histCheck.length; hi++) {
      var conceptoFila = histCheck[hi][9] ? histCheck[hi][9].toString() : "";
      var sufijoKey = "IDEMP:" + idempotenciaKey;
      if (conceptoFila.indexOf(sufijoKey) !== -1) {
        return {
          status: "SUCCESS", exito: true,
          idTx: histCheck[hi][0].toString(),
          mensaje: "Operación ya registrada (idempotencia)",
          duplicado: true
        };
      }
    }
  }

  var idTx = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
  var fechaTx = new Date();
  var fechaOp = payload.fechaOperativa || payload.fechaOperacion || "";
  if (fechaOp.toString().trim() !== "") {
    try {
      var fp = new Date(fechaOp.toString().trim() + "T12:00:00");
      if (!isNaN(fp.getTime())) fechaTx = fp;
    } catch (e) {}
  }

  var fuenteTasa = (payload.fuenteTasa || payload.fuente || (destino.moneda === "USDT" ? "USDT" : "MANUAL")).toString().toUpperCase();

  var concepto = "Compra " + montoDivisa.toFixed(2) + " " + destino.moneda + " a tasa " + tasa.toFixed(2) + " desde " + origen.nombre;
  if (payload.concepto && payload.concepto.toString().trim() !== "" && payload.concepto !== "Compra de divisa" && payload.concepto.indexOf("Compra") !== 0) {
    concepto = payload.concepto.toString().trim() + " | " + concepto;
  }
  if (idempotenciaKey !== "") {
    concepto = concepto + " | IDEMP:" + idempotenciaKey;
  }

  var fechaCdStr = Utilities.formatDate(fechaTx, "America/Caracas", "yyyy-MM-dd");
  var tasaRefCd = obtenerTasa(fechaCdStr, "USDT");
  var tasaFinalCd = tasa > 0 ? tasa : tasaRefCd;
  var fuenteFinalCd = tasa > 0 ? "MANUAL" : "USDT";

  sheetHistorial.appendRow([
    idTx, fechaTx, "COMPRA_DIVISA", origen.cuentaId, destino.cuentaId,
    montoBs, origen.moneda, montoBs, 0, concepto,
    0, 0, "COMPRA_DIVISA", "N", "ACUMULADO", "",
    tasaFinalCd, fuenteFinalCd, montoBs
  ]);

  actualizarSaldoEnHojaSaldos(origen.cuentaId, -montoBs);
  actualizarSaldoEnHojaSaldos(destino.cuentaId, +montoDivisa);

  return {
    status: "SUCCESS",
    exito: true,
    idTx: idTx,
    mensaje: "Compra de divisa registrada correctamente"
  };
}

function registrarTraspaso(payload) {
  var ss = obtenerSpreadsheet();
  var sheetHistorial = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  if (!sheetHistorial || !sheetSaldos) return { status: "ERROR", mensaje: "Faltan pestañas" };

  var idempotenciaKey = payload.idempotenciaKey || "";
  if (idempotenciaKey !== "") {
    var histCheck = sheetHistorial.getDataRange().getValues();
    var inicioBusqueda = histCheck.length > 100 ? histCheck.length - 100 : 1;
    for (var hi = inicioBusqueda; hi < histCheck.length; hi++) {
      var conceptoFila = histCheck[hi][9] ? histCheck[hi][9].toString() : "";
      var sufijoKey = "IDEMP:" + idempotenciaKey;
      if (conceptoFila.indexOf(sufijoKey) !== -1) {
        return {
          status: "SUCCESS",
          exito: true,
          idTx: histCheck[hi][0].toString(),
          mensaje: "Operación ya registrada (idempotencia)",
          duplicado: true
        };
      }
    }
  }

  var idTx = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
  var cuentaOrigen = (payload.cuentaOrigen || "").toString().trim();
  var cuentaDestino = (payload.cuentaDestino || "").toString().trim();
  var montoOrigen = _r2(limpiarNumero(payload.monto || 0));
  var montoDestino = _r2(limpiarNumero(payload.montoDestino || 0));
  var montoBs = _r2(limpiarNumero(payload.montoBs || 0));
  var monedaOrigen = (payload.monedaOrigen || monedaDeCuenta(cuentaOrigen) || "BS").toString().toUpperCase();
  var monedaDestino = (payload.monedaDestino || monedaDeCuenta(cuentaDestino) || "BS").toString().toUpperCase();
  var tipoTraspaso = payload.tipoTraspaso || "OTRO_BANCO";
  var concepto = payload.concepto || "Traspaso entre cuentas";
  var origenFondos = (payload.origenFondos || "ACUMULADO").toString().toUpperCase();
  var tasasReales = _resolverTasas(payload);
  var tasaUSD = tasasReales.tasaUSD;
  var tasaUSDT = tasasReales.tasaUSDT;

  if (montoOrigen <= 0) return { status: "ERROR", mensaje: "Monto inválido." };
  if (cuentaOrigen === "" || cuentaDestino === "") {
    return { status: "ERROR", mensaje: "Cuenta origen y destino son obligatorias." };
  }
  if (cuentaOrigen === cuentaDestino) {
    return { status: "ERROR", mensaje: "La cuenta origen y destino no pueden ser iguales." };
  }

  var fechaTx = new Date();
  if (payload.fechaOperacion && payload.fechaOperacion.toString().trim() !== "") {
    try {
      var fechaParseada = new Date(payload.fechaOperacion + "T12:00:00");
      if (!isNaN(fechaParseada.getTime())) fechaTx = fechaParseada;
    } catch (e) {}
  }

  var comision = 0;
  if (tipoTraspaso === "OTRO_BANCO") {
    comision = _r2(montoOrigen * 0.003);
  }

  var totalDebito = _r2(montoOrigen + comision);

  var saldoOrigen = obtenerSaldoCuenta(sheetSaldos, cuentaOrigen);
  if (saldoOrigen < totalDebito) {
    return {
      status: "ERROR",
      mensaje: "Fondos insuficientes en " + cuentaOrigen +
               ". Disponible: " + saldoOrigen.toFixed(2) + " " + monedaOrigen +
               " | Requerido: " + totalDebito.toFixed(2) + " " + monedaOrigen
    };
  }

  actualizarSaldoEnHojaSaldos(sheetSaldos, cuentaOrigen, totalDebito, false);
  actualizarSaldoEnHojaSaldos(sheetSaldos, cuentaDestino, montoDestino, true);

  var tipoDetalle = "TRASPASO_INTERBANCARIO";
  if (tipoTraspaso === "MISMO_BANCO") tipoDetalle = "TRASPASO_MISMO_BANCO";
  else if (tipoTraspaso === "PAGO_MOVIL") tipoDetalle = "TRASPASO_PAGO_MOVIL";

  var detalleCom = comision > 0
    ? " | Com: " + comision.toFixed(2) + " " + monedaOrigen
    : "";

  if (idempotenciaKey !== "") {
    concepto = concepto + " | IDEMP:" + idempotenciaKey;
  }

  var tasaFinalTr = monedaOrigen === "USDT" ? tasaUSDT : tasaUSD;
  var fuenteFinalTr = monedaOrigen === "USDT" ? "USDT" : "BCV";
  var montoBsTr = montoBs > 0 ? montoBs : (monedaOrigen === "BS" ? montoOrigen : _r2(montoOrigen * tasaFinalTr));

  sheetHistorial.appendRow([
    idTx, fechaTx, tipoDetalle, cuentaOrigen, cuentaDestino,
    montoOrigen, monedaOrigen, montoBsTr, comision,
    concepto + detalleCom +
      " | Enviado: " + montoOrigen.toFixed(2) + " " + monedaOrigen +
      " | Recibido: " + montoDestino.toFixed(2) + " " + monedaDestino,
    tasaUSD, tasaUSDT, "TRASPASO", "N", origenFondos, "",
    tasaFinalTr, fuenteFinalTr, montoBsTr
  ]);

  return {
    status: "SUCCESS", exito: true, idTx: idTx,
    mensaje: "Traspaso registrado correctamente",
    comision: comision,
    totalDebitado: totalDebito
  };
}

function registrarCargoFijoMensual(payload) {
  var ss = obtenerSpreadsheet();
  var sheetHistorial = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  if (!sheetHistorial || !sheetSaldos) return { status: "ERROR", mensaje: "Faltan pestañas" };
  var idTx = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
  var monto = limpiarNumero(payload.montoBs || payload.monto || 0);
  var cuentaSalida = payload.cuentaSalida || "Caja Efectivo Bs";
  var concepto = payload.concepto || "Cargo Fijo Mensual";
  var categoria = payload.categoria || "CARGO_FIJO";

  if (monto > 0) {
    var saldoDisponible = obtenerSaldoCuenta(sheetSaldos, cuentaSalida);
    if (saldoDisponible < monto) {
      return { status: "ERROR", mensaje: "Fondos insuficientes en " + cuentaSalida };
    }
    var fechaCfStr = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
    var tasaRefCf = obtenerTasa(fechaCfStr, "BCV");

    actualizarSaldoEnHojaSaldos(sheetSaldos, cuentaSalida, monto, false);
    sheetHistorial.appendRow([
      idTx, new Date(), "CARGO_FIJO", cuentaSalida, "GASTOS",
      monto, "BS", monto, 0, concepto,
      0, 0, categoria, "N", "ACUMULADO", "",
      tasaRefCf, "BCV", monto
    ]);
  }
  return { status: "SUCCESS", exito: true, idTx: idTx };
}
// ============================================================================
// VERIFICAR ESTADO DEL DÍA
// ============================================================================
function verificarEstadoDelDia() {
  var tz = "America/Caracas";
  var hoy = new Date();
  var diaSemana = Number(Utilities.formatDate(hoy, tz, "u"));
  var fechaHoy = Utilities.formatDate(hoy, tz, "yyyy-MM-dd");
  var ss = obtenerSpreadsheet();
  
  // Tasas
  var tasasCargadas = false, fechaVigente = "";
  var sheetTasas = ss.getSheetByName("TASAS_HISTORICO");
  if (sheetTasas && sheetTasas.getLastRow() >= 2) {
    var data = sheetTasas.getRange(2, 1, sheetTasas.getLastRow() - 1, 1).getValues();
    var fechasCargadas = {};
    for (var i = 0; i < data.length; i++) {
      var f = convertirAFecha(data[i][0]);
      if (f !== "") fechasCargadas[f] = true;
    }
    for (var d = 0; d < 5; d++) {
      var fechaCheck = new Date(hoy.getTime() - d * 24 * 60 * 60 * 1000);
      var fechaStr = Utilities.formatDate(fechaCheck, tz, "yyyy-MM-dd");
      if ([6,7].indexOf(Number(Utilities.formatDate(fechaCheck, tz, "u"))) !== -1) continue;
      if (fechasCargadas[fechaStr]) { tasasCargadas = true; fechaVigente = fechaStr; break; }
    }
  }

  // Último Cierre
  var ultimoCierre = "";
  var sheetCierres = ss.getSheetByName("HISTORIAL_CIERRES");
  if (sheetCierres && sheetCierres.getLastRow() >= 2) {
    var dataC = sheetCierres.getRange(2, 1, sheetCierres.getLastRow() - 1, 2).getValues();
    for (var c = 0; c < dataC.length; c++) {
      var fCierre = _normalizarFecha(dataC[c][1], tz);
      if (fCierre > ultimoCierre) ultimoCierre = fCierre;
    }
  }

  // Validar Fecha Esperada (saltando fines de semana)
  var ayer = new Date(hoy);
  if (diaSemana === 1) ayer.setDate(hoy.getDate() - 3);
  else if (diaSemana === 7) ayer.setDate(hoy.getDate() - 2);
  else ayer.setDate(hoy.getDate() - 1);
  
  var fechaEsperada = Utilities.formatDate(ayer, tz, "yyyy-MM-dd");
  var faltaCierre = (ultimoCierre < fechaEsperada) && (diaSemana !== 6 && diaSemana !== 7); 

  return { status: "SUCCESS", tasasCargadas: tasasCargadas, esFinDeSemana: (diaSemana === 6 || diaSemana === 7), fecha: fechaHoy, fechaVigente: fechaVigente, ultimoCierre: ultimoCierre, faltaCierre: faltaCierre };
}

// ============================================================================
// HELPER FECHA
// ============================================================================
function convertirAFecha(valor) {
  if (!valor) return "";
  try {
    if (valor instanceof Date) {
      return Utilities.formatDate(valor, "America/Caracas", "yyyy-MM-dd");
    }
        return valor.toString().substring(0, 10);
  } catch (e) {
    return "";
  }
}

function registrarFaltante(payload) {
  var ss = obtenerSpreadsheet();
  var sheetHistorial = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  if (!sheetHistorial) return { status: "ERROR", mensaje: "Falta HISTORIAL" };
  if (!sheetSaldos) return { status: "ERROR", mensaje: "Falta SALDOS" };

  // === IDEMPOTENCIA ===
  var idempotenciaKey = payload.idempotenciaKey || "";
  if (idempotenciaKey !== "") {
    var histCheck = sheetHistorial.getDataRange().getValues();
    var inicioBusqueda = histCheck.length > 100 ? histCheck.length - 100 : 1;
    for (var hi = inicioBusqueda; hi < histCheck.length; hi++) {
      var conceptoFila = histCheck[hi][9] ? histCheck[hi][9].toString() : "";
      var sufijoKey = "IDEMP:" + idempotenciaKey;
      if (conceptoFila.indexOf(sufijoKey) !== -1) {
        return {
          status: "SUCCESS", exito: true,
          idTx: histCheck[hi][0].toString(),
          mensaje: "Faltante ya registrado (idempotencia)",
          duplicado: true
        };
      }
    }
  }
  // === FIN IDEMPOTENCIA ===

  var idTx = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
  var montoBs = limpiarNumero(payload.montoBs || 0);
  var cuentaOrigen = payload.cuentaOrigen || "Caja Efectivo Bs";
  var nota = payload.nota || "";
 
  if (montoBs <= 0) return { status: "ERROR", mensaje: "Monto inválido." };

  var fechaTx = new Date();
  if (payload.fechaOperacion && payload.fechaOperacion.toString().trim() !== "") {
    try {
      var fechaParseada = new Date(payload.fechaOperacion + "T12:00:00");
      if (!isNaN(fechaParseada.getTime())) fechaTx = fechaParseada;
    } catch (e) {}
  }

  var saldoDisponible = obtenerSaldoCuenta(sheetSaldos, cuentaOrigen);
  if (saldoDisponible < montoBs) {
    return {
      status: "ERROR",
      mensaje: "Fondos insuficientes en " + cuentaOrigen +
               ". Disponible: " + saldoDisponible.toFixed(2) +
               " | Requerido: " + montoBs.toFixed(2)
    };
  }

  actualizarSaldoEnHojaSaldos(sheetSaldos, cuentaOrigen, montoBs, false);

  var concepto = "FALTANTE CIERRE" + (nota !== "" ? " - " + nota : "");
  if (idempotenciaKey !== "") {
    concepto = concepto + " | IDEMP:" + idempotenciaKey;
  }

  var fechaFaStr = Utilities.formatDate(fechaTx, "America/Caracas", "yyyy-MM-dd");
  var tasaRefFa = obtenerTasa(fechaFaStr, "BCV");
  var tasaFinalFa = (limpiarNumero(payload.tasaUSD || 0) > 0) ? limpiarNumero(payload.tasaUSD) : tasaRefFa;
  var fuenteFinalFa = (limpiarNumero(payload.tasaUSD || 0) > 0) ? "MANUAL" : "BCV";

  sheetHistorial.appendRow([
    idTx, fechaTx, "EGRESO", cuentaOrigen, "VARIAS",
    montoBs, "BS", montoBs, 0,
    concepto, limpiarNumero(payload.tasaUSD || 0), limpiarNumero(payload.tasaUSDT || 0), "FALTANTE", "N", "ACUMULADO", "",
    tasaFinalFa, fuenteFinalFa, montoBs
  ]);

  return { status: "SUCCESS", exito: true, idTx: idTx, mensaje: "Faltante registrado" };
}

function registrarIngreso(payload) {
  var ss = obtenerSpreadsheet();
  var sheetHistorial = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  if (!sheetHistorial) return { status: "ERROR", mensaje: "Falta HISTORIAL" };
  if (!sheetSaldos) return { status: "ERROR", mensaje: "Falta SALDOS" };

  var idempotenciaKey = payload.idempotenciaKey || "";
  if (idempotenciaKey !== "") {
    var histCheck = sheetHistorial.getDataRange().getValues();
    var inicioBusqueda = histCheck.length > 100 ? histCheck.length - 100 : 1;
    for (var hi = inicioBusqueda; hi < histCheck.length; hi++) {
      var conceptoFila = histCheck[hi][9] ? histCheck[hi][9].toString() : "";
      var sufijoKey = "IDEMP:" + idempotenciaKey;
      if (conceptoFila.indexOf(sufijoKey) !== -1) {
        return {
          status: "SUCCESS", exito: true,
          idTx: histCheck[hi][0].toString(),
          mensaje: "Operación ya registrada (idempotencia)",
          duplicado: true
        };
      }
    }
  }

  var idTx = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
  var montoBs = _r2(limpiarNumero(payload.montoBs || 0));
  var cuentaDestino = payload.cuentaDestino || "Caja Efectivo Bs";
  var concepto = payload.concepto || "Ingreso";
  var categoria = payload.categoria || "VENTA";
  var parteDelCierre = (categoria === "VENTA" || categoria === "COBRO_CLIENTE") ? "S" : "N";
  var origenFondos = (payload.origenFondos || "VENTA_DIA").toString().toUpperCase();
  var tasasReales = _resolverTasas(payload);
  var tasaUSD = tasasReales.tasaUSD;
  var tasaUSDT = tasasReales.tasaUSDT;

  if (montoBs <= 0) return { status: "ERROR", mensaje: "Monto inválido." };

  var fechaTx = new Date();
  if (payload.fechaOperacion && payload.fechaOperacion.toString().trim() !== "") {
    try {
      var fechaParseada = new Date(payload.fechaOperacion + "T12:00:00");
      if (!isNaN(fechaParseada.getTime())) fechaTx = fechaParseada;
    } catch (e) {}
  }

  var fechaOpStr = Utilities.formatDate(fechaTx, "America/Caracas", "yyyy-MM-dd");
  if (tasaUSD <= 0) tasaUSD = obtenerTasa(fechaOpStr, "BCV");
  if (tasaUSDT <= 0) tasaUSDT = obtenerTasa(fechaOpStr, "USDT");

  if (idempotenciaKey !== "") {
    concepto = concepto + " | IDEMP:" + idempotenciaKey;
  }

  if (payload.cuentasDesglose && payload.cuentasDesglose.length > 0) {
    for (var k = 0; k < payload.cuentasDesglose.length; k++) {
      var it = payload.cuentasDesglose[k];
      var ctaD = (it.cuenta || "Caja Efectivo Bs").toString().trim();
      var montoNat = _r2(limpiarNumero(it.monto || 0));
      var monedaNat = (it.moneda || monedaDeCuenta(ctaD) || "BS").toString().toUpperCase();
      if (montoNat <= 0) continue;

      actualizarSaldoEnHojaSaldos(sheetSaldos, ctaD, montoNat, true);

      var idTxPart = k === 0 ? idTx : "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
      var tasaAp = monedaNat === "USDT" ? tasaUSDT : (monedaNat === "USD" ? tasaUSD : 1);
      var fuenteAp = monedaNat === "USDT" ? "USDT" : "BCV";
      var montoBsEq = (monedaNat === "BS") ? montoNat : _r2(montoNat * tasaAp);

      sheetHistorial.appendRow([
        idTxPart, fechaTx, "INGRESO", "VARIAS", ctaD,
        montoNat, monedaNat, montoBsEq, 0, concepto,
        tasaUSD, tasaUSDT, categoria, parteDelCierre, origenFondos, "",
        tasaAp, fuenteAp, montoBsEq
      ]);
    }
  } else {
    var monedaDest = monedaDeCuenta(cuentaDestino);
    var tasaAp = monedaDest === "USDT" ? tasaUSDT : (monedaDest === "USD" ? tasaUSD : 1);
    var fuenteAp = monedaDest === "USDT" ? "USDT" : "BCV";
    var montoDivisaPayload = limpiarNumero(payload.montoDivisa || payload.montoOriginal || 0);
    var montoNativo = montoBs;

    if (monedaDest === "USDT" || monedaDest === "USD") {
      if (montoDivisaPayload > 0) montoNativo = _r2(montoDivisaPayload);
      else if (tasaAp > 0) montoNativo = _r2(montoBs / tasaAp);
    }

    actualizarSaldoEnHojaSaldos(sheetSaldos, cuentaDestino, montoNativo, true);

    sheetHistorial.appendRow([
      idTx, fechaTx, "INGRESO", "VARIAS", cuentaDestino,
      montoNativo, monedaDest, montoBs, 0, concepto,
      tasaUSD, tasaUSDT, categoria, parteDelCierre, origenFondos, "",
      tasaAp, fuenteAp, montoBs
    ]);
  }

  return {
    status: "SUCCESS", exito: true, idTx: idTx,
    mensaje: "Ingreso registrado correctamente"
  };
}

// ============================================================================
// CUENTAS PENDIENTES (POR PAGAR)
// ============================================================================

function registrarPendiente(payload) {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("CUENTAS_PENDIENTES");
  if (!sheet) {
    sheet = ss.insertSheet("CUENTAS_PENDIENTES");
    sheet.appendRow([
      "ID", "Fecha", "Vencimiento", "Tipo", "Tercero",
      "Concepto", "Monto", "Moneda", "Estado", "Fecha Pago", "ID Tx Pago", "Nota"
    ]);
  }

  var tipo = (payload.tipo || "POR_PAGAR").toString().toUpperCase();
  var tercero = (payload.tercero || "").toString().trim();
  var concepto = (payload.concepto || "").toString().trim();
  var monto = limpiarNumero(payload.monto || 0);
  var moneda = (payload.moneda || "BS").toString().toUpperCase();
  var fechaVencimiento = (payload.fechaVencimiento || "").toString().trim();
  var nota = (payload.nota || "").toString().trim();

  if (monto <= 0) return { status: "ERROR", mensaje: "Monto inválido." };
  if (tercero === "") return { status: "ERROR", mensaje: "Tercero obligatorio." };

  var fechaRegistro = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  var id = "CP-" + Math.floor(Math.random() * 900000 + 100000);

  sheet.appendRow([
    id, fechaRegistro, fechaVencimiento, tipo, tercero,
    concepto, monto, moneda, "PENDIENTE", "", "", nota
  ]);

  return {
    status: "SUCCESS",
    exito: true,
    id: id,
    mensaje: "Pendiente registrado correctamente"
  };
}

function marcarPendientePagado(payload) {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("CUENTAS_PENDIENTES");
  if (!sheet) return { status: "ERROR", mensaje: "No existe CUENTAS_PENDIENTES" };

  var id = (payload.id || "").toString().trim();
  if (id === "") return { status: "ERROR", mensaje: "Falta el ID." };

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { status: "ERROR", mensaje: "No hay pendientes." };

  var data = sheet.getRange(2, 1, lastRow - 1, 12).getValues();
  var fechaHoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");

  for (var i = 0; i < data.length; i++) {
    if (data[i][0].toString().trim() === id) {
      sheet.getRange(i + 2, 9).setValue("PAGADO");
      sheet.getRange(i + 2, 10).setValue(fechaHoy);
      sheet.getRange(i + 2, 11).setValue(payload.idTxPago || "");
      return {
        status: "SUCCESS",
        exito: true,
        mensaje: "Pendiente marcado como pagado"
      };
    }
  }

  return { status: "ERROR", mensaje: "No se encontró el ID: " + id };
}

function obtenerPendientes(params) {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("CUENTAS_PENDIENTES");
  if (!sheet) return { status: "ERROR", pendientes: [], totalPorPagar: 0 };

  var soloActivos = true;
  if (params && params.todos === "true") soloActivos = false;

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { status: "SUCCESS", pendientes: [], totalPorPagar: 0 };

  var data = sheet.getRange(2, 1, lastRow - 1, 12).getValues();
  var pendientes = [];
  var totalPorPagar = 0;

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var estado = row[8] ? row[8].toString().toUpperCase() : "PENDIENTE";
    if (soloActivos && estado !== "PENDIENTE") continue;

    var monto = limpiarNumero(row[6]);
    var moneda = row[7] ? row[7].toString() : "BS";

    var item = {
      id: row[0] ? row[0].toString() : "",
      fechaRegistro: row[1] ? row[1].toString().substring(0, 10) : "",
      fechaVencimiento: row[2] ? row[2].toString().substring(0, 10) : "",
      tipo: row[3] ? row[3].toString() : "POR_PAGAR",
      tercero: row[4] ? row[4].toString() : "",
      concepto: row[5] ? row[5].toString() : "",
      monto: monto,
      moneda: moneda,
      estado: estado,
      fechaPago: row[9] ? row[9].toString().substring(0, 10) : "",
      idTxPago: row[10] ? row[10].toString() : "",
      nota: row[11] ? row[11].toString() : ""
    };
    pendientes.push(item);

    if (estado === "PENDIENTE" && item.tipo === "POR_PAGAR") {
      // Solo sumamos en Bs para el total (si es otra moneda, no la suma aquí)
      if (moneda === "BS") totalPorPagar += monto;
    }
  }

  return {
    status: "SUCCESS",
    pendientes: pendientes,
    totalPorPagar: totalPorPagar
  };
}

// ============================================================================
// 8. FORMATEO AUTOMÁTICO DEL SHEET
// ============================================================================
// ============================================================================
// RESUMEN GERENCIAL
// ============================================================================
function obtenerResumenGerencial(params) {
  var fecha = "";
  if (params) fecha = (params.fecha || "").toString().trim();
  if (fecha === "") fecha = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");

  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  if (!sheetHist) return { status: "ERROR", mensaje: "Falta HISTORIAL" };

  var tz = "America/Caracas";

  // === LEER SALDOS ACTUALES ===
  var saldosActuales = {};
  if (sheetSaldos) {
    var lastRowS = sheetSaldos.getLastRow();
    if (lastRowS >= 2) {
      var dataS = sheetSaldos.getRange(2, 1, lastRowS - 1, 2).getValues();
      for (var i = 0; i < dataS.length; i++) {
        var cta = dataS[i][0] ? dataS[i][0].toString().trim() : "";
        if (cta !== "") saldosActuales[cta] = limpiarNumero(dataS[i][1]);
      }
    }
  }

  // === LEER HISTORIAL ===
  var lastRow = sheetHist.getLastRow();
  if (lastRow < 2) {
    return {
      status: "SUCCESS",
      fecha: fecha,
      ventas: { pos: 0, pm: 0, efectivo: 0, divisas: 0 },
      saldos: [],
      resumen: { ingresos: 0, egresos: 0, comisiones: 0, ganancia: 0, margen: 0 },
      categorias: [],
      totales: { ingresos: 0, egresos: 0 }
    };
  }

  var data = sheetHist.getRange(2, 1, lastRow - 1, 16).getValues();

  // === MÓVIMIENTOS POSTERIORES AL DÍA ===
  // (para reconstruir el saldo inicio del día)
  var movsPosteriores = {};

  // === TOTALES DEL DÍA ===
  var ventasPOS = 0, ventasPM = 0, ventasEfectivo = 0, ventasDivisas = 0;
  var ingresosDia = 0, egresosDia = 0, comisionesDia = 0;
  var porCategoria = {};
  var porCuentaDia = {};

  for (var j = 0; j < data.length; j++) {
    var row = data[j];
    var idTx = row[0] ? row[0].toString().trim().toUpperCase() : "";
    if (idTx.indexOf("TX-") !== 0) continue;

    var f = "";
    try {
      var vf = row[1];
      if (vf instanceof Date) f = Utilities.formatDate(vf, tz, "yyyy-MM-dd");
      else f = vf.toString().substring(0, 10);
    } catch (e) { f = row[1].toString().substring(0, 10); }

    var tipo = row[2] ? row[2].toString().toUpperCase() : "OPERACION";
    var origen = row[3] ? row[3].toString() : "";
    var destino = row[4] ? row[4].toString() : "";
    var montoNeto = limpiarNumero(row[7]);
    var comision = limpiarNumero(row[8]);
    var categoria = row[12] ? row[12].toString() : "";
    var moneda = row[6] ? row[6].toString().toUpperCase() : "BS";

    var esDelDia = (f === fecha);
    var esPosterior = (f > fecha);

    // === MÓVIMIENTOS POSTERIORES (para retro-calcular saldo inicio) ===
    if (esPosterior) {
      // Revertimos el efecto de este movimiento
      var ctaAfectada = "";
      var esSumaParaSaldo = false;
      if (tipo.indexOf("INGRESO") !== -1 || tipo.indexOf("CIERRE") !== -1) {
        ctaAfectada = destino;
        esSumaParaSaldo = true;
      } else if (tipo.indexOf("EGRESO") !== -1 || tipo.indexOf("NOMINA") !== -1 ||
                 tipo.indexOf("LIQUIDACION") !== -1 || tipo.indexOf("CARGO") !== -1) {
        ctaAfectada = origen;
        esSumaParaSaldo = false;
      } else if (tipo.indexOf("TRASPASO") !== -1) {
        // Ambos: origen baja, destino sube
        if (origen) {
          movsPosteriores[origen] = (movsPosteriores[origen] || 0) + montoNeto;
        }
        if (destino) {
          movsPosteriores[destino] = (movsPosteriores[destino] || 0) - montoNeto;
        }
        continue;
      } else if (tipo.indexOf("COMPRA_DIVISA") !== -1) {
        // Origen baja montoBs, destino sube montoDivisa
        var montoBsDiv = limpiarNumero(row[5]);
        if (origen) movsPosteriores[origen] = (movsPosteriores[origen] || 0) + montoBsDiv;
        if (destino) movsPosteriores[destino] = (movsPosteriores[destino] || 0) - montoNeto;
        continue;
      }

      if (ctaAfectada) {
        // si fue suma (+), hay que restar para ir al día anterior
        // si fue resta (−), hay que sumar
        var efecto = esSumaParaSaldo ? -montoNeto : montoNeto;
        movsPosteriores[ctaAfectada] = (movsPosteriores[ctaAfectada] || 0) + efecto;
      }
      continue;
    }

    if (!esDelDia) continue;

    // === CONTABILIZAR DEL DÍA ===
    var esIngreso = tipo.indexOf("INGRESO") !== -1 ||
                    tipo.indexOf("CIERRE_POS") !== -1 ||
                    tipo.indexOf("CIERRE_PAGO_MOVIL") !== -1;

    if (tipo === "CIERRE_POS") {
      ventasPOS += montoNeto;
      ingresosDia += montoNeto;
    } else if (tipo === "CIERRE_PAGO_MOVIL") {
      ventasPM += montoNeto;
      ingresosDia += montoNeto;
    } else if (esIngreso) {
      ingresosDia += montoNeto;
      if (moneda === "USD" || moneda === "USDT") {
        ventasDivisas += montoNeto;
      } else {
        ventasEfectivo += montoNeto;
      }
    } else {
      // Egresos
      if (tipo.indexOf("NOMINA") !== -1 || tipo.indexOf("LIQUIDACION") !== -1) {
        egresosDia += montoNeto;
      } else if (tipo.indexOf("TRASPASO") !== -1 || tipo.indexOf("COMPRA_DIVISA") !== -1 || tipo.indexOf("PRESTAMO") !== -1 || categoria === "PRESTAMO_TRABAJADOR" || categoria === "PRESTAMO") {
        // Préstamos, Traspasos y compra divisa no son egresos reales
      } else {
        egresosDia += montoNeto;
      }
    }
    comisionesDia += comision;

    if (categoria !== "" && !esIngreso && tipo.indexOf("TRASPASO") === -1 && tipo.indexOf("COMPRA_DIVISA") === -1) {
      if (!porCategoria[categoria]) porCategoria[categoria] = 0;
      porCategoria[categoria] += montoNeto;
    }

    // Movimientos del día por cuenta (para bloque de saldos)
    var ctaDia = "";
    var deltaDia = 0;
    if (esIngreso) {
      ctaDia = destino;
      deltaDia = montoNeto;
    } else if (tipo.indexOf("TRASPASO") !== -1) {
      // Ignoramos para el resumen por cuenta (es cambio interno)
      continue;
    } else if (tipo.indexOf("COMPRA_DIVISA") !== -1) {
      continue;
    } else {
      ctaDia = origen;
      deltaDia = -montoNeto;
    }
    if (ctaDia) {
      if (!porCuentaDia[ctaDia]) porCuentaDia[ctaDia] = { ingresos: 0, egresos: 0 };
      if (deltaDia > 0) porCuentaDia[ctaDia].ingresos += deltaDia;
      else porCuentaDia[ctaDia].egresos += Math.abs(deltaDia);
    }
  }

  // === ARMAR BLOQUE SALDOS ===
  var saldosArr = [];
  var cuentas = Object.keys(saldosActuales);
  for (var k = 0; k < cuentas.length; k++) {
    var c = cuentas[k];
    var saldoActual = saldosActuales[c] || 0;
    var ajuste = movsPosteriores[c] || 0;
    var saldoFinalDia = saldoActual + ajuste; // saldo al cerrar ese día
    var mov = porCuentaDia[c] || { ingresos: 0, egresos: 0 };
    var saldoInicio = saldoFinalDia - mov.ingresos + mov.egresos;

    saldosArr.push({
      cuenta: c,
      inicio: saldoInicio,
      ingresos: mov.ingresos,
      egresos: mov.egresos,
      final: saldoFinalDia
    });
  }

  // === ARMAR CATEGORÍAS ===
  var catArr = [];
  for (var cc in porCategoria) {
    catArr.push({ nombre: cc, monto: porCategoria[cc] });
  }
  catArr.sort(function(a, b) { return b.monto - a.monto; });

  // === ARMAR RESUMEN ===
  var ganancia = ingresosDia - egresosDia;
  var margen = ingresosDia > 0 ? (ganancia / ingresosDia * 100) : 0;

  return {
    status: "SUCCESS",
    fecha: fecha,
    ventas: {
      pos: ventasPOS,
      pm: ventasPM,
      efectivo: ventasEfectivo,
      divisas: ventasDivisas
    },
    saldos: saldosArr,
    resumen: {
      ingresos: ingresosDia,
      egresos: egresosDia,
      comisiones: comisionesDia,
      ganancia: ganancia,
      margen: margen
    },
    categorias: catArr
  };
}
function onOpen() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var hojas = ["SALDOS", "HISTORIAL", "HISTORIAL_CIERRES", "NOMINA_PERSONAL", "CONFIG", "TASAS_HISTORICO", "DIFERENCIAS_CAMBIARIAS", "MAESTRO_CUENTAS"];
  hojas.forEach(function(nombre) {
    var sheet = ss.getSheetByName(nombre);
    if (!sheet) return;
    try {
      var lastCol = sheet.getLastColumn();
      if (lastCol > 0) {
        for (var i = 1; i <= lastCol; i++) {
          sheet.autoResizeColumn(i);
        }
        for (var j = 1; j <= lastCol; j++) {
          var ancho = sheet.getColumnWidth(j);
          if (ancho > 300) sheet.setColumnWidth(j, 300);
          if (ancho < 80) sheet.setColumnWidth(j, 80);
        }
      }
      if (nombre === "SALDOS") {
        sheet.getRange("B2:B").setNumberFormat("#,##0.00");
      } else if (nombre === "HISTORIAL") {
        sheet.getRange("A2:A").setNumberFormat("@");
        sheet.getRange("B2:B").setNumberFormat("dd/mm/yyyy hh:mm");
        sheet.getRange("F2:F").setNumberFormat("#,##0.00");
        sheet.getRange("H2:H").setNumberFormat("#,##0.00");
        sheet.getRange("I2:I").setNumberFormat("#,##0.00");
        sheet.getRange("K2:K").setNumberFormat("#,##0.00");
        sheet.getRange("L2:L").setNumberFormat("#,##0.00");
      } else if (nombre === "HISTORIAL_CIERRES") {
        sheet.getRange("B2:B").setNumberFormat("dd/mm/yyyy hh:mm");
        sheet.getRange("C2:H").setNumberFormat("#,##0.00");
        sheet.getRange("K2:L").setNumberFormat("#,##0.00");
      } else if (nombre === "NOMINA_PERSONAL") {
        sheet.getRange("E2:E").setNumberFormat("dd/mm/yyyy");
        sheet.getRange("F2:G").setNumberFormat("#,##0.00");
        sheet.getRange("J2:K").setNumberFormat("#,##0.00");
        sheet.getRange("L2:L").setNumberFormat("dd/mm/yyyy");
      } else if (nombre === "CONFIG") {
        sheet.getRange("B2:B").setNumberFormat("#,##0.00");
      } else if (nombre === "TASAS_HISTORICO") {
        sheet.getRange("A2:A").setNumberFormat("dd/mm/yyyy");
        sheet.getRange("B2:E").setNumberFormat("#,##0.00");
      } else if (nombre === "DIFERENCIAS_CAMBIARIAS") {
        sheet.getRange("B2:B").setNumberFormat("dd/mm/yyyy");
        sheet.getRange("C2:H").setNumberFormat("#,##0.00");
      }
    } catch (e) {}
  });
}



function obtenerDetalleCierre(payload) {
  var idCierre = "";
  var fechaCierre = "";
  var ventaTotalPayload = 0;
  var descuadrePayload = 0;
  var tasaBCVPayload = 0;
  if (payload) {
    idCierre = (payload.idCierre || "").toString().trim();
    fechaCierre = (payload.fechaCierre || "").toString().trim();
    ventaTotalPayload = limpiarNumero(payload.ventaTotal || 0);
    descuadrePayload = limpiarNumero(payload.descuadre || 0);
    tasaBCVPayload = limpiarNumero(payload.tasaBCV || 0);
  }
  if (idCierre === "") return { status: "ERROR", mensaje: "Falta idCierre" };

  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  if (!sheetHist) return { status: "ERROR", mensaje: "Falta HISTORIAL" };

  var lastRow = sheetHist.getLastRow();
  if (lastRow < 2) return { status: "SUCCESS", distribucion: [], gastosVenta: [], gastosAcumulado: [] };

  var tz = "America/Caracas";
  var data = sheetHist.getRange(2, 1, lastRow - 1, 16).getValues();

  var distribucion = [];
  var gastosVenta = [];
  var gastosAcumulado = [];

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var idTx = row[0] ? row[0].toString().trim().toUpperCase() : "";
    if (idTx.indexOf("TX-") !== 0) continue;

    var idSesion = row[15] ? row[15].toString().trim() : "";
    var fechaFila = _normalizarFecha(row[1], tz);
    var coincidePorId = (idSesion === idCierre);
    var coincidePorFecha = (idSesion === "" && fechaFila === fechaCierre);
    if (!coincidePorId && !coincidePorFecha) continue;

    var tipo = row[2] ? row[2].toString().toUpperCase() : "";
    var cuenta = row[4] ? row[4].toString() : "";
    var monto = limpiarNumero(row[5]);
    var montoNeto = limpiarNumero(row[7]);
    var comision = limpiarNumero(row[8]);
    var concepto = row[9] ? row[9].toString() : "";
    var categoria = row[12] ? row[12].toString() : "";
    var marca = row[13] ? row[13].toString().toUpperCase() : "";
    var origenFondos = row[14] ? row[14].toString().toUpperCase() : "ACUMULADO";

    if (tipo.indexOf("CIERRE_POS") === 0) {
      distribucion.push({ cuenta: cuenta, metodo: "POS", monto: monto, montoNeto: montoNeto, comision: comision, concepto: concepto });
    } else if (tipo.indexOf("CIERRE_PAGO_MOVIL") === 0) {
      distribucion.push({ cuenta: cuenta, metodo: "PM", monto: monto, montoNeto: montoNeto, comision: 0, concepto: concepto });
    } else if (tipo.indexOf("INGRESO") === 0 && marca === "S") {
      distribucion.push({ cuenta: cuenta, metodo: "VENTA_DIA", monto: monto, montoNeto: montoNeto, comision: 0, concepto: concepto });
    } else if (tipo.indexOf("EGRESO") === 0 || tipo.indexOf("PAGO_NOMINA") === 0 || tipo.indexOf("LIQUIDACION") === 0 || tipo.indexOf("PRESTAMO") === 0 || tipo.indexOf("TRASPASO") === 0 || tipo.indexOf("FALTANTE") === 0) {
      var item = {
        idTx: idTx, tipo: tipo, cuenta: cuenta, monto: monto,
        montoNeto: montoNeto, comision: comision, concepto: concepto,
        categoria: categoria, origenFondos: origenFondos
      };
      if (origenFondos === "VENTA_DIA") {
        gastosVenta.push(item);
      } else if (tipo.indexOf("TRASPASO") !== 0) {
        gastosAcumulado.push(item);
      }
    }
  }

  var distribucionPorCuenta = {};
  var totalDistribucion = 0;
  for (var d = 0; d < distribucion.length; d++) {
    var itD = distribucion[d];
    var cta = itD.cuenta;
    if (!distribucionPorCuenta[cta]) {
      distribucionPorCuenta[cta] = { cuenta: cta, pos: 0, pm: 0, total: 0, items: [] };
    }
    var neto = itD.montoNeto > 0 ? itD.montoNeto : itD.monto;
    if (itD.metodo === "POS") distribucionPorCuenta[cta].pos += neto;
    else if (itD.metodo === "PM") distribucionPorCuenta[cta].pm += neto;
    else distribucionPorCuenta[cta].pos += neto;

    distribucionPorCuenta[cta].total += neto;
    distribucionPorCuenta[cta].items.push({ metodo: itD.metodo, monto: neto, concepto: itD.concepto || "" });
    totalDistribucion += neto;
  }

  var gastosVentaPorCat = {};
  var totalGastosVenta = 0;
  for (var gv = 0; gv < gastosVenta.length; gv++) {
    var itG = gastosVenta[gv];
    var cat = itG.categoria || "OTROS";
    var montoGasto = itG.montoNeto + itG.comision;
    if (!gastosVentaPorCat[cat]) gastosVentaPorCat[cat] = { categoria: cat, monto: 0, items: [] };
    gastosVentaPorCat[cat].monto += montoGasto;
    gastosVentaPorCat[cat].items.push(itG);
    totalGastosVenta += montoGasto;
  }

  var gastosAcumPorCat = {};
  var totalGastosAcum = 0;
  for (var ga = 0; ga < gastosAcumulado.length; ga++) {
    var itA = gastosAcumulado[ga];
    var cat2 = itA.categoria || "OTROS";
    var montoGasto2 = itA.montoNeto + itA.comision;
    if (!gastosAcumPorCat[cat2]) gastosAcumPorCat[cat2] = { categoria: cat2, monto: 0, items: [] };
    gastosAcumPorCat[cat2].monto += montoGasto2;
    gastosAcumPorCat[cat2].items.push(itA);
    totalGastosAcum += montoGasto2;
  }

  var arrDistribucion = [];
  for (var k1 in distribucionPorCuenta) arrDistribucion.push(distribucionPorCuenta[k1]);
  var arrGastosVenta = [];
  for (var k2 in gastosVentaPorCat) arrGastosVenta.push(gastosVentaPorCat[k2]);
  var arrGastosAcum = [];
  for (var k3 in gastosAcumPorCat) arrGastosAcum.push(gastosAcumPorCat[k3]);

  var pendientes = [];
  var totalPendientes = 0;
  var sheetCP = ss.getSheetByName("CUENTAS_PENDIENTES");
  if (sheetCP) {
    var lastCP = sheetCP.getLastRow();
    if (lastCP >= 2) {
      var dataCP = sheetCP.getRange(2, 1, lastCP - 1, 12).getValues();
      for (var p = 0; p < dataCP.length; p++) {
        var estadoP = dataCP[p][8] ? dataCP[p][8].toString().toUpperCase() : "";
        if (estadoP !== "PENDIENTE") continue;
        var montoP = limpiarNumero(dataCP[p][6]);
        var monedaP = dataCP[p][7] ? dataCP[p][7].toString().toUpperCase() : "BS";
        pendientes.push({ tercero: dataCP[p][4] ? dataCP[p][4].toString() : "", concepto: dataCP[p][5] ? dataCP[p][5].toString() : "", monto: montoP, moneda: monedaP });
        if (monedaP === "BS") totalPendientes += montoP;
      }
    }
  }

  var ventaTotal = ventaTotalPayload;
  var descuadreCierre = descuadrePayload;
  var tasaBCV = tasaBCVPayload;
  var tasaUSDT = 0;
  var horaCierre = "";
  var sheetCierres = ss.getSheetByName("HISTORIAL_CIERRES");
  if (sheetCierres) {
    var lastC = sheetCierres.getLastRow();
    if (lastC >= 2) {
      var dataC = sheetCierres.getRange(2, 1, lastC - 1, 12).getValues();
      for (var c2 = 0; c2 < dataC.length; c2++) {
        if (dataC[c2][0].toString().trim() === idCierre) {
          ventaTotal = limpiarNumero(dataC[c2][3]);
          descuadreCierre = limpiarNumero(dataC[c2][7]);
          tasaBCV = limpiarNumero(dataC[c2][10]);
          tasaUSDT = limpiarNumero(dataC[c2][11]);
          try {
            var vfh = dataC[c2][1];
            if (vfh instanceof Date) horaCierre = Utilities.formatDate(vfh, tz, "HH:mm");
            else {
              var matchH = vfh.toString().match(/(\d{1,2}):(\d{2})/);
              if (matchH) horaCierre = matchH[0];
            }
          } catch (e) {}
          break;
        }
      }
    }
  }
  
  return {
    status: "SUCCESS", idCierre: idCierre, distribucion: arrDistribucion, gastosVenta: arrGastosVenta, gastosAcumulado: arrGastosAcum,
    totalDistribucion: totalDistribucion, totalGastosVenta: totalGastosVenta, totalGastosAcumulado: totalGastosAcum,
    ventaTotal: ventaTotal, descuadreCierre: descuadreCierre, tasaBCV: tasaBCV, tasaUSDT: tasaUSDT, horaCierre: horaCierre,
    pendientes: pendientes, totalPendientes: totalPendientes
  };
}

function _normalizarFecha(valor, tz) {
  if (!valor) return "";
  if (valor instanceof Date) {
    return Utilities.formatDate(valor, tz || "America/Caracas", "yyyy-MM-dd");
  }
  var str = valor.toString().trim();
  if (str === "") return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.substring(0, 10);
  var partesFecha = str.split(' ')[0];
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(partesFecha)) {
    var p = partesFecha.split('/');
    var dd = p[0].length === 1 ? '0' + p[0] : p[0];
    var mm = p[1].length === 1 ? '0' + p[1] : p[1];
    return p[2] + '-' + mm + '-' + dd;
  }
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(partesFecha)) {
    var p2 = partesFecha.split('/');
    var mm2 = p2[0].length === 1 ? '0' + p2[0] : p2[0];
    var dd2 = p2[1].length === 1 ? '0' + p2[1] : p2[1];
    return p2[2] + '-' + mm2 + '-' + dd2;
  }
  return str.substring(0, 10);
}

function obtenerCierresDelRango(payload) {
  var desde = "";
  var hasta = "";
  if (payload) {
    desde = (payload.fechaDesde || "").toString().trim();
    hasta = (payload.fechaHasta || "").toString().trim();
  }
  if (desde === "" || hasta === "") {
    var hoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
    desde = hoy; hasta = hoy;
  }

  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("HISTORIAL_CIERRES");
  if (!sheet) return { status: "ERROR", cierres: [] };

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { status: "SUCCESS", cierres: [] };

  var tz = "America/Caracas";
  var data = sheet.getRange(2, 1, lastRow - 1, 12).getValues();
  var cierres = [];

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var idCierre = row[0] ? row[0].toString().trim() : "";
    if (idCierre === "") continue;

    var f = "";
    try {
      var vf = row[1];
      if (vf instanceof Date) f = Utilities.formatDate(vf, tz, "yyyy-MM-dd");
      else f = vf.toString().substring(0, 10);
    } catch (e) { continue; }

    if (f < desde || f > hasta) continue;

    cierres.push({
      idCierre: idCierre, fecha: f,
      montoVentaUSD: limpiarNumero(row[2]), ventaEsperadaBs: limpiarNumero(row[3]),
      ventaUSDT: limpiarNumero(row[4]), totalEquivalenteBs: limpiarNumero(row[5]),
      totalCobradoUSD: limpiarNumero(row[6]), descuadreBs: limpiarNumero(row[7]),
      estado: row[8] ? row[8].toString() : "CERRADO", observacion: row[9] ? row[9].toString() : "",
      tasaUSD: limpiarNumero(row[10]), tasaUSDT: limpiarNumero(row[11])
    });
  }

  cierres.reverse();
  return { status: "SUCCESS", fechaDesde: desde, fechaHasta: hasta, cierres: cierres, cantidad: cierres.length };
}

function obtenerHistorialPrestamos(payload) {
  var cedula = "";
  if (payload) cedula = (payload.cedula || "").toString().trim();
  if (cedula === "") return { status: "ERROR", mensaje: "Falta cédula", historial: [], deudaActual: 0 };

  var cedulaClean = cedula.replace(/[^0-9]/g, "");
  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  if (!sheetHist) return { status: "ERROR", historial: [], deudaActual: 0 };

  var lastRow = sheetHist.getLastRow();
  if (lastRow < 2) return { status: "SUCCESS", historial: [], deudaActual: 0 };

  var tz = "America/Caracas";
  var data = sheetHist.getRange(2, 1, lastRow - 1, 16).getValues();
  var historial = [];

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var idTx = row[0] ? row[0].toString().trim().toUpperCase() : "";
    if (idTx.indexOf("TX-") !== 0) continue;

    var categoria = row[12] ? row[12].toString().toUpperCase() : "";
    if (categoria !== "PRESTAMO_TRABAJADOR") continue;

    var concepto = row[9] ? row[9].toString() : "";
    if (concepto.indexOf(cedulaClean) === -1) continue;

    var f = _normalizarFecha(row[1], tz);
    var monto = limpiarNumero(row[5]);
    var montoNeto = limpiarNumero(row[7]);

    historial.push({ idTx: idTx, fecha: f, monto: montoNeto > 0 ? montoNeto : monto, concepto: concepto });
  }

  historial.reverse();
  var deudaActual = 0;
  var sheetTrab = ss.getSheetByName("NOMINA_PERSONAL") || ss.getSheetByName("TRABAJADORES") || ss.getSheetByName("PERSONAL");
  if (sheetTrab) {
    var dataT = sheetTrab.getDataRange().getValues();
    for (var j = 1; j < dataT.length; j++) {
      var cedT = (dataT[j][2] || dataT[j][0] || "").toString().replace(/[^0-9]/g, "");
      if (cedT === cedulaClean) {
        deudaActual = limpiarNumero(dataT[j][9] || 0);
        break;
      }
    }
  }

  return { status: "SUCCESS", cedula: cedula, historial: historial, deudaActual: deudaActual, cantidad: historial.length };
}

function migrarDeudasHistoricas() {
  Logger.log('=== INICIO MIGRACION ===');
  var ss = obtenerSpreadsheet();
  var sheetTrab = ss.getSheetByName("NOMINA_PERSONAL");
  var sheetHist = ss.getSheetByName("HISTORIAL");
  if (!sheetTrab || !sheetHist) return;

  var lastT = sheetTrab.getLastRow();
  if (lastT < 2) return;
  var dataT = sheetTrab.getRange(2, 1, lastT - 1, 13).getValues();
  
  var trabajadores = [];
  for (var i = 0; i < dataT.length; i++) {
    var cedula = (dataT[i][2] || "").toString().replace(/[^0-9]/g, "");
    var deudaActual = limpiarNumero(dataT[i][9] || 0);
    if (cedula !== "" && deudaActual > 0) {
      trabajadores.push({ cedula: cedula, nombre: dataT[i][1] ? dataT[i][1].toString().trim() : "", deudaActual: deudaActual });
    }
  }

  var lastH = sheetHist.getLastRow();
  var sumaPorCedula = {};
  if (lastH >= 2) {
    var dataH = sheetHist.getRange(2, 1, lastH - 1, 16).getValues();
    for (var j = 0; j < dataH.length; j++) {
      var cat = dataH[j][12] ? dataH[j][12].toString().toUpperCase() : "";
      if (cat !== "PRESTAMO_TRABAJADOR") continue;
      var matchCed = dataH[j][9] ? dataH[j][9].toString().match(/\(V-?(\d+)\)|V-?(\d+)/) : null;
      if (!matchCed) continue;
      var cedConc = (matchCed[1] || matchCed[2] || "").replace(/[^0-9]/g, "");
      if (cedConc === "") continue;
      var montoBs = limpiarNumero(dataH[j][7] || dataH[j][5] || 0);
      var tasa = limpiarNumero(dataH[j][10] || 1);
      if (!sumaPorCedula[cedConc]) sumaPorCedula[cedConc] = 0;
      sumaPorCedula[cedConc] += (tasa > 0 ? montoBs / tasa : 0);
    }
  }

  var hoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  var tasaDefault = 871.37;
  var cfg = obtenerTasasConfig();
  if (cfg && cfg.tasaUSD) tasaDefault = cfg.tasaUSD;

  var filasMigrar = [];
  for (var k = 0; k < trabajadores.length; k++) {
    var t = trabajadores[k];
    var deudaPrevia = Math.round((t.deudaActual - (sumaPorCedula[t.cedula] || 0)) * 100) / 100;
    if (deudaPrevia < 0.01) continue;
    
    filasMigrar.push([
      "TX-HIST-" + t.cedula + "-" + Date.now(), hoy, "EGRESO", "PERSONAL", "VARIAS",
      (deudaPrevia * tasaDefault), "BS", (deudaPrevia * tasaDefault), 0,
      "PRESTAMO HISTORICO - " + t.nombre + " (V-" + t.cedula + ") | $" + deudaPrevia.toFixed(2),
      tasaDefault, 0, "PRESTAMO_TRABAJADOR", "S", "ACUMULADO", ""
    ]);
  }

  if (filasMigrar.length > 0) {
    sheetHist.getRange(lastH + 1, 1, filasMigrar.length, 16).setValues(filasMigrar);
  }
}

function _normCuenta(s) { return (s || "").toString().toUpperCase().replace(/[_ ]/g, "").trim(); }

function _parseCuentasMulti(str) {
  var res = [];
  if (!str) return res;
  var partes = str.toString().split("|");
  for (var i = 0; i < partes.length; i++) {
    var m = partes[i].trim().match(/^([^:]+):\s*\+?\s*([\d.,]+)\s*([A-Z]{2,4})?/);
    if (!m) continue;
    var monto = limpiarNumero(m[2]);
    if (monto > 0 && m[1].toLowerCase().indexOf("comisión") !== 0 && m[1].toLowerCase().indexOf("comision") !== 0) {
      res.push({ cuenta: m[1].trim(), monto: monto, moneda: (m[3] || "BS").toUpperCase() });
    }
  }
  return res;
}

function _deltasDeMovimiento(mov, cuentaNorm) {
  var deltas = [];
  var tipo = mov.tipo;

  if (tipo.indexOf("PAGO_NOMINA") === 0 || tipo.indexOf("LIQUIDACION") === 0) {
    _parseCuentasMulti(mov.concepto).forEach(function(p) { if (_normCuenta(p.cuenta) === cuentaNorm) deltas.push(-p.monto); });
    return deltas;
  }
  if (tipo.indexOf("COMPRA_DIVISA") === 0) {
    if (_normCuenta(mov.origen) === cuentaNorm) deltas.push(-mov.monto);
    if (_normCuenta(mov.destino) === cuentaNorm) {
      var mDiv = mov.concepto.match(/([\d.,]+)\s+a\s+tasa/i);
      if (mDiv) deltas.push(limpiarNumero(mDiv[1]));
    }
    return deltas;
  }
  if (tipo.indexOf("TRASPASO") === 0) {
    var enviado = limpiarNumero((mov.concepto.match(/Enviado:\s*([\d.,]+)/) || [0, mov.monto])[1]);
    var recibido = limpiarNumero((mov.concepto.match(/Recibido:\s*([\d.,]+)/) || [0, mov.montoNeto])[1]);
    var com = limpiarNumero((mov.concepto.match(/Com:\s*([\d.,]+)/) || [0, 0])[1]);
    if (_normCuenta(mov.origen) === cuentaNorm) deltas.push(-(enviado + com));
    if (_normCuenta(mov.destino) === cuentaNorm) deltas.push(recibido);
    return deltas;
  }
  if (tipo.indexOf("CIERRE_POS") === 0 || tipo.indexOf("CIERRE_PAGO_MOVIL") === 0) {
    if (_normCuenta(mov.destino) === cuentaNorm) deltas.push(mov.montoNeto > 0 ? mov.montoNeto : mov.monto);
    return deltas;
  }
  if (tipo.indexOf("INGRESO") === 0) {
    var partesI = _parseCuentasMulti(mov.destino);
    if (partesI.length > 0) partesI.forEach(function(p) { if (_normCuenta(p.cuenta) === cuentaNorm) deltas.push(p.monto); });
    else if (_normCuenta(mov.destino) === cuentaNorm) deltas.push(mov.montoNeto > 0 ? mov.montoNeto : mov.monto);
    return deltas;
  }
  if (tipo.indexOf("EGRESO") === 0 || tipo.indexOf("CARGO") === 0 || tipo.indexOf("PRESTAMO") === 0 || tipo.indexOf("FALTANTE") === 0) {
    var partesE = _parseCuentasMulti(mov.origen);
    if (partesE.length > 0) {
      partesE.forEach(function(p, idx) {
        if (_normCuenta(p.cuenta) === cuentaNorm) {
          var d = -p.monto;
          if (idx === 0 && mov.comision > 0) {
            var comApl = mov.comision;
            if (p.moneda === "USD" && mov.tasaUSD > 0) comApl = mov.comision / mov.tasaUSD;
            else if (p.moneda === "USDT" && mov.tasaUSDT > 0) comApl = mov.comision / mov.tasaUSDT;
            d -= comApl;
          }
          deltas.push(d);
        }
      });
    } else if (_normCuenta(mov.origen) === cuentaNorm) deltas.push(-mov.monto);
    return deltas;
  }
  return deltas;
}

function obtenerConciliacionPorCuenta(payload) {
  var desde = _normalizarFecha((payload.fechaDesde || "").toString().trim(), "America/Caracas");
  var hasta = _normalizarFecha((payload.fechaHasta || "").toString().trim(), "America/Caracas");
  if (desde === "" || hasta === "") {
    var hoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
    desde = hoy; hasta = hoy;
  }

  var ss = obtenerSpreadsheet();
  var sheetSaldos = ss.getSheetByName("SALDOS");
  var sheetHist = ss.getSheetByName("HISTORIAL");
  if (!sheetSaldos || !sheetHist) return { status: "ERROR", mensaje: "Faltan pestañas" };

  var saldosActuales = {};
  var lastS = sheetSaldos.getLastRow();
  if (lastS >= 2) {
    var dataS = sheetSaldos.getRange(2, 1, lastS - 1, 2).getValues();
    for (var i = 0; i < dataS.length; i++) {
      var cta = dataS[i][0] ? dataS[i][0].toString().trim() : "";
      if (cta) saldosActuales[cta] = limpiarNumero(dataS[i][1]);
    }
  }

  var tz = "America/Caracas";
  var lastH = sheetHist.getLastRow();
  var movimientos = [];
  if (lastH >= 2) {
    var dataH = sheetHist.getRange(2, 1, lastH - 1, 16).getValues();
    for (var j = 0; j < dataH.length; j++) {
      var row = dataH[j];
      var idTx = row[0] ? row[0].toString().trim().toUpperCase() : "";
      if (idTx.indexOf("TX-") !== 0) continue;
      var f = _normalizarFecha(row[1], tz);
      if (f === "") continue;
      movimientos.push({
        fecha: f, tipo: row[2] ? row[2].toString().toUpperCase() : "",
        origen: row[3] ? row[3].toString() : "", destino: row[4] ? row[4].toString() : "",
        monto: limpiarNumero(row[5]), montoNeto: limpiarNumero(row[7]), comision: limpiarNumero(row[8]),
        concepto: row[9] ? row[9].toString() : "", categoria: row[12] ? row[12].toString() : "",
        tasaUSD: limpiarNumero(row[10]), tasaUSDT: limpiarNumero(row[11])
      });
    }
  }

  var tasaRango = 0;
  for (var tr = 0; tr < movimientos.length; tr++) {
    var mv = movimientos[tr];
    if (mv.fecha >= desde && mv.fecha <= hasta && mv.tasaUSD > 0) { tasaRango = mv.tasaUSD; break; }
  }
  if (tasaRango === 0) {
    for (var tr2 = movimientos.length - 1; tr2 >= 0; tr2--) {
      if (movimientos[tr2].tasaUSD > 0) { tasaRango = movimientos[tr2].tasaUSD; break; }
    }
  }
  if (tasaRango === 0) {
    var cfg = obtenerTasasConfig();
    if (cfg && cfg.tasas && cfg.tasas.BCV) tasaRango = cfg.tasas.BCV;
  }

  var resultado = [];
  for (var k = 0; k < Object.keys(saldosActuales).length; k++) {
    var cuenta = Object.keys(saldosActuales)[k];
    var cuentaNorm = _normCuenta(cuenta);
    var saldoActual = saldosActuales[cuenta];
    var ingresosRango = 0, egresosRango = 0, ajustePosterior = 0, movsCuenta = [];

    for (var m = 0; m < movimientos.length; m++) {
      var mov = movimientos[m];
      var esEnRango = (mov.fecha >= desde && mov.fecha <= hasta);
      var esPosterior = (mov.fecha > hasta);
      if (!esEnRango && !esPosterior) continue;

      var deltas = _deltasDeMovimiento(mov, cuentaNorm);
      if (deltas.length === 0) continue;

      var deltaTotal = 0;
      for (var d = 0; d < deltas.length; d++) deltaTotal += deltas[d];

      if (esEnRango) {
        if (deltaTotal > 0) ingresosRango += deltaTotal;
        else egresosRango += Math.abs(deltaTotal);
        movsCuenta.push({
          fecha: mov.fecha, tipo: mov.tipo, concepto: mov.concepto, categoria: mov.categoria,
          monto: Math.abs(deltaTotal), signo: deltaTotal > 0 ? 1 : -1,
          tasaUSD: mov.tasaUSD > 0 ? mov.tasaUSD : tasaRango, tasaUSDT: mov.tasaUSDT
        });
      } else {
        ajustePosterior += deltaTotal;
      }
    }

    var saldoFinalRango = saldoActual - ajustePosterior;
    var saldoInicioRango = saldoFinalRango - ingresosRango + egresosRango;

    resultado.push({
      cuenta: cuenta, saldoInicio: saldoInicioRango, ingresos: ingresosRango, egresos: egresosRango,
      esperado: saldoFinalRango, saldoActual: saldoActual, tasaUSD: tasaRango, movimientos: movsCuenta
    });
  }

  return { status: "SUCCESS", fechaDesde: desde, fechaHasta: hasta, tasaUSD: tasaRango, cuentas: resultado };
}

function obtenerPendientesPorPagar() {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("CUENTAS_PENDIENTES");
  if (!sheet) return { status: "ERROR", pendientes: [] };
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { status: "SUCCESS", pendientes: [] };

  var data = sheet.getRange(2, 1, lastRow - 1, 12).getValues();
  var pendientes = [];

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var estado = row[8] ? row[8].toString().toUpperCase() : "PENDIENTE";
    if (estado !== "PENDIENTE") continue; 
    pendientes.push({
      id: row[0] ? row[0].toString() : "", tercero: row[4] ? row[4].toString() : "",
      concepto: row[5] ? row[5].toString() : "", monto: limpiarNumero(row[6]), moneda: row[7] ? row[7].toString() : "BS"
    });
  }
  return { status: "SUCCESS", pendientes: pendientes };
}

function procesarOperacionTrabajador(payload) {
  var ss = obtenerSpreadsheet();
  var sheetHistorial = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  if (!sheetHistorial || !sheetSaldos) return { status: "ERROR", mensaje: "Faltan pestañas" };

  var fechaOp = payload.fechaOperacion || Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  var cedulaBuscada = (payload.cedula || "").toString().trim();

  if (cedulaBuscada !== "") {
    // Calcular Lunes y Domingo de la semana de la operación
    var d = new Date(fechaOp + "T12:00:00");
    var diaSemana = d.getDay() || 7; 
    d.setDate(d.getDate() - diaSemana + 1); // Lunes
    var lunesStr = Utilities.formatDate(d, "America/Caracas", "yyyy-MM-dd");
    d.setDate(d.getDate() + 6); // Domingo
    var domingoStr = Utilities.formatDate(d, "America/Caracas", "yyyy-MM-dd");

    var histData = sheetHistorial.getDataRange().getValues();
    for (var h = 1; h < histData.length; h++) {
      var rowH = histData[h];
      var tipoH = rowH[2] ? rowH[2].toString().toUpperCase() : "";
      if (tipoH === "PAGO_NOMINA" || tipoH === "LIQUIDACION_FINAL") {
        var fRow = _normalizarFecha(rowH[1], "America/Caracas");
        if (fRow >= lunesStr && fRow <= domingoStr && (rowH[9] || "").toString().indexOf(cedulaBuscada) !== -1) {
          return { status: "ERROR", mensaje: "Este trabajador ya fue pagado en esta semana (" + lunesStr + " al " + domingoStr + ")." };
        }
      }
    }
  }

  var idempotenciaKey = payload.idempotenciaKey || "";
  if (idempotenciaKey !== "") {
    var histCheck = sheetHistorial.getDataRange().getValues();
    for (var hi = Math.max(1, histCheck.length - 100); hi < histCheck.length; hi++) {
      if ((histCheck[hi][9] || "").toString().indexOf("IDEMP:" + idempotenciaKey) !== -1) {
        return { status: "SUCCESS", exito: true, idTx: histCheck[hi][0].toString(), mensaje: "Ya registrado", duplicado: true };
      }
    }
  }

  var idTx = "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
  var montoBsNeto = limpiarNumero(payload.montoBsNeto || payload.montoBsCalculado || 0);
  var comisionBs = limpiarNumero(payload.comisionBs || 0);
  var tasaUSD = limpiarNumero(payload.tasaUSD || 0);
  var tipoOperacion = payload.tipoOperacion || "PAGO_NOMINA";
  var cedula = payload.cedula || "";
  var nombre = payload.nombre || "";
  var esLiquidacion = tipoOperacion.toUpperCase().indexOf("LIQUIDACI") !== -1 || tipoOperacion.toUpperCase().indexOf("FINIQUITO") !== -1;
  var descuentoDeudaUSD = limpiarNumero(payload.descuentoDeuda || 0);
  var descuentoFaltasUSD = limpiarNumero(payload.descuentoFaltas || 0);
  var nuevaDeuda = limpiarNumero(payload.nuevoSaldoDeuda || 0);
  var fuentes = payload.fuentesPago;

  if (!fuentes || !Array.isArray(fuentes) || fuentes.length === 0) return { status: "ERROR", mensaje: "Debes agregar al menos una fuente de pago." };

  var sumaFuentes = 0;
  for (var fi = 0; fi < fuentes.length; fi++) { sumaFuentes += limpiarNumero(fuentes[fi].monto || 0); }
  if (Math.abs(sumaFuentes - montoBsNeto) > 0.01) return { status: "ERROR", mensaje: "Suma de fuentes no coincide con el neto." };

  var descripcionFuentes = [];
  var totalComisionCalculada = 0;
  var filasHistorial = [];

  var origenFondos = (payload.origenFondos || "ACUMULADO").toString().toUpperCase();
  var conceptoBase = (esLiquidacion ? "LIQUIDACIÓN FINAL - " : "PAGO NÓMINA - ") + tipoOperacion + ": " + nombre + " (V-" + cedula + ")";
  if (idempotenciaKey !== "") conceptoBase += " | IDEMP:" + idempotenciaKey;
  if (descuentoDeudaUSD > 0.01) conceptoBase += " | Desc. préstamo: $" + descuentoDeudaUSD.toFixed(2) + " USD";
  if (descuentoFaltasUSD > 0.01) conceptoBase += " | Desc. faltas: $" + descuentoFaltasUSD.toFixed(2) + " USD";
  
  var tasaFinalProc = tasaUSD;
  var fuenteFinalProc = "SISTEMA";

  // === PROCESAR FUENTES Y CREAR UNA FILA POR CUENTA (CERO VARIAS) ===
  for (var fi = 0; fi < fuentes.length; fi++) {
    var cuentaF = (fuentes[fi].cuenta || "").toString().trim();
    var montoF = limpiarNumero(fuentes[fi].monto || 0);
    var metodoF = (fuentes[fi].metodo || "EFECTIVO").toString().toUpperCase();
    if (cuentaF === "" || montoF <= 0) continue;

    var comisionF = metodoF === "EFECTIVO" ? 0 : montoF * 0.003;
    var totalDebitarF = montoF + comisionF;
    
    if (obtenerSaldoCuenta(sheetSaldos, cuentaF) < totalDebitarF) {
      return { status: "ERROR", mensaje: "Fondos insuficientes en " + cuentaF };
    }

    actualizarSaldoEnHojaSaldos(sheetSaldos, cuentaF, totalDebitarF, false);
    descripcionFuentes.push(cuentaF + ": " + montoF.toFixed(2));
    
    var idTxPart = fi === 0 ? idTx : "TX-" + Math.floor(Math.random() * 900000000 + 100000000);
    var conceptoPart = conceptoBase + " | " + cuentaF + ": " + montoF.toFixed(2);

    filasHistorial.push([
      idTxPart, new Date(), esLiquidacion ? "LIQUIDACION_FINAL" : "PAGO_NOMINA",
      cuentaF, "PERSONAL", totalDebitarF, "BS", montoF, comisionF,
      conceptoPart, tasaUSD, 0, esLiquidacion ? "LIQUIDACION" : "NOMINA", "N", origenFondos, "",
      tasaFinalProc, fuenteFinalProc, montoF
    ]);

    totalComisionCalculada += comisionF;
  }

  // Guardar todas las filas de la nómina en el historial de un solo golpe
  if (filasHistorial.length > 0) {
    var lastHRow = sheetHistorial.getLastRow();
    var targetRow = lastHRow === 0 ? 1 : lastHRow + 1;
    sheetHistorial.getRange(targetRow, 1, filasHistorial.length, filasHistorial[0].length).setValues(filasHistorial);
  }

  // === ACTUALIZAR DEUDAS Y ESTADO DEL TRABAJADOR ===
  var sheetTrab = ss.getSheetByName("NOMINA_PERSONAL") || ss.getSheetByName("TRABAJADORES") || ss.getSheetByName("PERSONAL");
  if (sheetTrab) {
    var data = sheetTrab.getDataRange().getValues();
    var cedulaBuscadaClean = cedula.toString().replace(/[^0-9]/g, "");
    for (var i = 1; i < data.length; i++) {
      var cedulaFila = (data[i][2] || data[i][0] || "").toString().replace(/[^0-9]/g, "");
      if (cedulaFila === cedulaBuscadaClean && cedulaBuscadaClean !== "") {
        if (!esLiquidacion && descuentoDeudaUSD > 0) {
          var deudaActualEnHoja = limpiarNumero(data[i][9] || 0);
          var nuevaDeudaCalculada = deudaActualEnHoja - descuentoDeudaUSD;
          if (nuevaDeudaCalculada < 0) nuevaDeudaCalculada = 0;
          sheetTrab.getRange(i + 1, 10).setValue(nuevaDeudaCalculada);
          nuevaDeuda = nuevaDeudaCalculada;
        }
        if (esLiquidacion) {
          sheetTrab.getRange(i + 1, 9).setValue("INACTIVO");
          sheetTrab.getRange(i + 1, 12).setValue(payload.fechaEgreso || Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd"));
          sheetTrab.getRange(i + 1, 10).setValue(0);
        }
        break;
      }
    }
  }

  // === GUARDAR RECIBO ===
  try {
    var sheetRecibos = ss.getSheetByName("RECIBOS_DETALLE");
    if (!sheetRecibos) {
      sheetRecibos = ss.insertSheet("RECIBOS_DETALLE");
      sheetRecibos.appendRow(["ID_TX", "FECHA", "CEDULA", "TIPO", "DETALLE_JSON"]);
    }
    var reciboData = {
      idTx: idTx, tipo: tipoOperacion, nombre: nombre, cedula: cedula,
      cuenta: descripcionFuentes.join(" | "),
      detSemana: limpiarNumero(payload.detSemana || 0), detPrestaciones: limpiarNumero(payload.detPrestaciones || 0),
      detVacaciones: limpiarNumero(payload.detVacaciones || 0), detUtilidades: limpiarNumero(payload.detUtilidades || 0),
      detAyudaFamiliar: limpiarNumero(payload.detAyudaFamiliar || 0), detBonoAlimenticio: limpiarNumero(payload.detBonoAlimenticio || 0),
      detComision: limpiarNumero(payload.detComision || 0), totalSalarial: limpiarNumero(payload.totalSalarial || 0),
      totalNoSalarial: limpiarNumero(payload.totalNoSalarial || 0), montoBrutoUSD: limpiarNumero(payload.montoBruto || 0),
      descuentoDeuda: descuentoDeudaUSD, descuentoFaltas: descuentoFaltasUSD, deudaAnterior: limpiarNumero(payload.deudaAnterior || 0),
      montoUSD: limpiarNumero(payload.montoTotal || 0), montoBs: montoBsNeto, tasa: tasaUSD, nuevoSaldoDeuda: nuevaDeuda,
      fecha: Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd HH:mm:ss"),
      antiguedad: payload.antiguedad || "", fechaEgreso: payload.fechaEgreso || "",
      textoLegal: payload.notaLegal || (esLiquidacion ? "HE RECIBIDO A MI ENTERA SATISFACCION EL PAGO DE MI LIQUIDACIÓN" : "HE RECIBIDO A MI ENTERA SATISFACCION POR MI SEMANA DE TRABAJO"),
      notaLegalBono: payload.notaLegalBono || null, adicionales: payload.adicionales || []
    };
    sheetRecibos.appendRow([idTx, reciboData.fecha, cedula, esLiquidacion ? "LIQUIDACION_FINAL" : "PAGO_NOMINA", JSON.stringify(reciboData)]);
  } catch (errRecibo) {}

  return { status: "SUCCESS", exito: true, idTx: idTx, mensaje: "Pago registrado correctamente" };
}

function obtenerDetalleRecibo(payload) {
  var idTx = payload ? (payload.idTx || payload.id || "").toString().trim().toUpperCase() : "";
  if (idTx === "") return { status: "ERROR", mensaje: "Falta idTx" };

  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("RECIBOS_DETALLE");
  if (!sheet) return { status: "ERROR", mensaje: "No existe la hoja RECIBOS_DETALLE" };

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { status: "ERROR", mensaje: "No hay recibos guardados" };

  var data = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
  for (var i = 0; i < data.length; i++) {
    if ((data[i][0] || "").toString().trim().toUpperCase() === idTx) {
      try { return { status: "SUCCESS", exito: true, recibo: JSON.parse(data[i][4] || "{}") }; } catch (e) { return { status: "ERROR", mensaje: "Error al parsear JSON" }; }
    }
  }
  return { status: "ERROR", mensaje: "Recibo no encontrado para el idTx: " + idTx };
}

// ESTA ES LA FUNCIÓN BUENA (COPIAR Y PEGAR)
function _resolverTasas(payload) {
  var fechaOp = payload.fechaOperacion || Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  var hoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  var tasaUSD = limpiarNumero(payload.tasaUSD || 0);
  var tasaUSDT = limpiarNumero(payload.tasaUSDT || 0);

  if (fechaOp < hoy) {
    var tasaHist = obtenerTasaPorFecha(fechaOp);
    if (tasaHist && tasaHist.BCV > 0) {
      tasaUSD = tasaHist.BCV;
      tasaUSDT = tasaHist.USDT;
    }
  }
  return { tasaUSD: tasaUSD, tasaUSDT: tasaUSDT };
}

function _calcularEstadisticasRango(desde, hasta) {
  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  var sheetDif = ss.getSheetByName("DIFERENCIAS_CAMBIARIAS");
  
  var resultado = {
    ventas: 0, comisiones: 0, ventasNetas: 0,
    proveedores: 0, personal: 0, nomina: 0, servicios: 0, otros: 0, comprasDivisa: 0,
    totalEgresos: 0, gastosNoOperativos: 0,
    perdidaCambiariaUSD: 0, perdidaCambiariaBs: 0,
    ganancia: 0, margen: 0, movimientos: 0
  };
  
  if (!sheetHist) return resultado;
  var lastRow = sheetHist.getLastRow();
  if (lastRow < 2) return resultado;

  var tz = "America/Caracas";
  var data = sheetHist.getRange(2, 1, lastRow - 1, 16).getValues();

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var idTx = row[0] ? row[0].toString().trim().toUpperCase() : "";
    if (idTx.indexOf("TX-") !== 0) continue;

    var f = _normalizarFecha(row[1], tz);
    if (f === "" || f < desde || f > hasta) continue;

    resultado.movimientos++;
    var tipo = row[2] ? row[2].toString().toUpperCase() : "";
    var monto = limpiarNumero(row[5]);
    var montoNeto = limpiarNumero(row[7]);
    var comision = limpiarNumero(row[8]);
    var concepto = row[9] ? row[9].toString().toUpperCase() : "";
    var categoria = row[12] ? row[12].toString().toUpperCase() : "";

    var esIngreso = tipo.indexOf("INGRESO") === 0 || tipo.indexOf("CIERRE") === 0;

    if (esIngreso) {
      // SOLO contamos como venta si es un CIERRE o si es un INGRESO categorizado explícitamente como VENTA
      var esVentaReal = (tipo.indexOf("CIERRE") === 0) || 
                        (tipo === "INGRESO" && (categoria === "VENTA" || categoria === "VENTAS"));
      
      if (esVentaReal) {
        var brutoBs = (montoNeto > 0 ? montoNeto : monto) + comision;
        resultado.ventas += brutoBs;
        resultado.comisiones += comision;
      }
    } else {
      var neto = montoNeto > 0 ? montoNeto : monto;
      
      if (tipo.indexOf("TRASPASO") === 0) {
        resultado.gastosNoOperativos += comision; // Comisión de traspaso va a gasto financiero
        continue;
      }

      // 1. EXCLUIMOS PRÉSTAMOS
      if (tipo.indexOf("PRESTAMO") === 0 || categoria === "PRESTAMO_TRABAJADOR") continue;
      
      // 2. EXCLUIMOS EL GASTO DE LA COMISIÓN DEL CIERRE PARA NO DOBLE CONTAR
      if (categoria === "GASTOS_BANCARIOS" && concepto.indexOf("COMISIÓN CIERRE") !== -1) continue;
      
      // 3. COMPRA DE DIVISAS (P2P): No es egreso, es cambio de activo. No afecta la ganancia.
      if (tipo.indexOf("COMPRA_DIVISA") === 0) {
        // Solo registramos la comisión bancaria como gasto si existiera
        if (comision > 0) resultado.gastosNoOperativos += comision;
        continue; // Sale del bucle sin sumar a totalEgresos
      } 
      
      // 4. GASTOS NO OPERATIVOS
      if (categoria === "GASTO_FINANCIERO" || categoria === "IMPUESTOS" || categoria === "AJUSTE_CAJA" || categoria === "RETIRO_DUENO" || categoria === "GASTOS_PERSONALES") {
        resultado.gastosNoOperativos += neto;
      } 
      // 5. GASTOS OPERATIVOS REALES
      else if (tipo.indexOf("NOMINA") !== -1 || tipo.indexOf("LIQUIDACION") !== -1 || tipo.indexOf("PAGO_NOMINA") !== -1) {
        resultado.nomina += neto;
        resultado.totalEgresos += neto;
      } else if (categoria === "PERSONAL") {
        resultado.personal += neto;
        resultado.totalEgresos += neto;
      } else if (categoria === "PROVEEDORES" || categoria === "PAGO A PROVEEDORES") {
        resultado.proveedores += neto;
        resultado.totalEgresos += neto;
      } else if (categoria === "SERVICIOS" || categoria === "SERVICIOS BÁSICOS" || categoria === "ALQUILER") {
        resultado.servicios += neto;
        resultado.totalEgresos += neto;
      } else {
        resultado.otros += neto;
        resultado.totalEgresos += neto;
      }
    }
  }

  if (sheetDif) {
    var lastDif = sheetDif.getLastRow();
    if (lastDif >= 2) {
      var dataDif = sheetDif.getRange(2, 1, lastDif - 1, 8).getValues();
      for (var d = 0; d < dataDif.length; d++) {
        var fechaDif = _normalizarFecha(dataDif[d][1], tz);
        if (fechaDif >= desde && fechaDif <= hasta) {
          var difUsd = limpiarNumero(dataDif[d][7]);
          var tasaCierre = limpiarNumero(dataDif[d][3]);
          resultado.perdidaCambiariaUSD += difUsd;
          resultado.perdidaCambiariaBs += (difUsd * tasaCierre);
        }
      }
    }
  }

  resultado.ventasNetas = resultado.ventas - resultado.comisiones;
  // La ganancia se calcula SOLO con egresos operativos reales y pérdida cambiaria.
  // Las compras de divisas ya fueron ignoradas en el bucle.
  resultado.ganancia = resultado.ventasNetas - resultado.totalEgresos - resultado.perdidaCambiariaBs;
  resultado.margen = resultado.ventasNetas > 0 ? (resultado.ganancia / resultado.ventasNetas) * 100 : 0;

  return resultado;
}

function obtenerEstadisticas(payload) {
  var desde = "";
  var hasta = "";
  if (payload) {
    desde = (payload.fechaDesde || "").toString().trim();
    hasta = (payload.fechaHasta || "").toString().trim();
  }
  if (desde === "" || hasta === "") {
    var hoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
    desde = hoy;
    hasta = hoy;
  }

  var actual = _calcularEstadisticasRango(desde, hasta);

  // Calcular rango anterior de igual longitud
  var d1 = new Date(desde + "T12:00:00");
  var d2 = new Date(hasta + "T12:00:00");
  var dias = Math.round((d2.getTime() - d1.getTime()) / 86400000) + 1;
  var prevHasta = new Date(d1.getTime() - 86400000);
  var prevDesde = new Date(prevHasta.getTime() - (dias - 1) * 86400000);
  var prevDesdeStr = Utilities.formatDate(prevDesde, "America/Caracas", "yyyy-MM-dd");
  var prevHastaStr = Utilities.formatDate(prevHasta, "America/Caracas", "yyyy-MM-dd");

  var anterior = _calcularEstadisticasRango(prevDesdeStr, prevHastaStr);

  // Calcular variaciones %
  function varPct(act, ant) {
    if (ant <= 0) return act > 0 ? 100 : 0;
    return ((act - ant) / ant) * 100;
  }

  return {
    status: "SUCCESS",
    fechaDesde: desde,
    fechaHasta: hasta,
    fechaDesdeAnterior: prevDesdeStr,
    fechaHastaAnterior: prevHastaStr,
    actual: actual,
    anterior: anterior,
    variaciones: {
      ventas: varPct(actual.ventas, anterior.ventas),
      egresos: varPct(actual.totalEgresos, anterior.totalEgresos),
      ganancia: varPct(actual.ganancia, anterior.ganancia),
      personal: varPct(actual.personal, anterior.personal),
      nomina: varPct(actual.nomina, anterior.nomina),
      proveedores: varPct(actual.proveedores, anterior.proveedores),
      comisiones: varPct(actual.comisiones, anterior.comisiones),
      servicios: varPct(actual.servicios, anterior.servicios)
    }
  };
}
function limpiarSobranteFalso() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");

  if (!sheetHist || !sheetSaldos) {
    SpreadsheetApp.getUi().alert("No se encontraron las hojas.");
    return;
  }

  var data = sheetHist.getDataRange().getValues();
  var filaAEliminar = -1;
  var montoFalso = 0;

  // Buscamos la transacción exacta del error
  for (var i = 0; i < data.length; i++) {
    if (data[i][0] === "TX-143082294") {
      filaAEliminar = i + 1;
      montoFalso = data[i][5]; // El monto está en la columna F
      break;
    }
  }

  if (filaAEliminar !== -1) {
    // 1. Borramos la fila de HISTORIAL
    sheetHist.deleteRow(filaAEliminar);
    
    // 2. Restamos el dinero falso del saldo de Caja Efectivo Bs
    var dataSaldos = sheetSaldos.getDataRange().getValues();
    for (var j = 0; j < dataSaldos.length; j++) {
      if (dataSaldos[j][0] === "Caja Efectivo Bs") {
        var saldoActual = dataSaldos[j][1];
        var nuevoSaldo = saldoActual - montoFalso;
        sheetSaldos.getRange(j + 1, 2).setValue(nuevoSaldo);
        break;
      }
    }
    SpreadsheetApp.getUi().alert("✅ ¡Listo! Se borró el sobrante falso de " + montoFalso + " Bs y se corrigió el saldo de la Caja.");
  } else {
    SpreadsheetApp.getUi().alert("No se encontró el error. Quizás ya lo borraste.");
  }
}
function TEST_SimularCierre() {
  var payloadPrueba = {
    fechaOperacion: Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd"),
    tasaUSD: 890.00,
    tasaUSDT: 1000.00,
    descuadreBs: 10.00, // Simulamos un descuadre de 10 Bs (menor a 50)
    desglose: {
      "Bancamiga": {
        punto: 1000.00,
        pagoMovil: 500.00,
        comision1Activa: true,
        comision2Activa: true
      }
    }
  };
  
  var resultado = registrarCierreJornada(payloadPrueba);
  Logger.log(resultado);
}
function PRUEBA_OPERACION_DESTINO() {
  var payload = {
    tipoOperacion: "EGRESO",
    categoria: "Pago a Proveedores",
    concepto: "Prueba de destino",
    montoBsPagado: 10,
    cuentaSalida: "Caja Efectivo Bs",
    proveedor: "PROVEEDOR DE PRUEBA", // Simulamos que Flutter envía esto
    tasaUSD: 890,
    fechaOperacion: Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd")
  };
  
  var res = registrarOperacion(payload);
  Logger.log(res);
}
// ============================================================================
// 9. GESTIÓN DE TRABAJADORES (ALTA Y BAJA)
// ============================================================================

function registrarNuevoTrabajador(payload) {
  var ss = obtenerSpreadsheet();
  var sheetTrab = ss.getSheetByName("NOMINA_PERSONAL");
  if (!sheetTrab) return { status: "ERROR", mensaje: "No existe NOMINA_PERSONAL" };

  var cedula = (payload.cedula || "").toString().trim();
  var nombre = (payload.nombre || "").toString().trim().toUpperCase();
  var cargo = (payload.cargo || "").toString().trim();
  var fechaIngreso = (payload.fechaIngreso || "").toString().trim();
  var sueldoBase = limpiarNumero(payload.sueldoBase || 0);
  var ayudaFamiliar = limpiarNumero(payload.ayudaFamiliar || 0);
  var frecuencia = (payload.frecuencia || "Semanal").toString().trim();
  var bonoAlimenticio = limpiarNumero(payload.bonoAlimenticio || 0);

  if (cedula === "" || nombre === "") {
    return { status: "ERROR", mensaje: "La cédula y el nombre son obligatorios." };
  }

  // Validar que no exista la cédula
  var data = sheetTrab.getDataRange().getValues();
  var cedulaClean = cedula.replace(/[^0-9]/g, "");
  for (var i = 1; i < data.length; i++) {
    var cedFila = (data[i][2] || data[i][0] || "").toString().replace(/[^0-9]/g, "");
    if (cedFila === cedulaClean && cedulaClean !== "") {
      return { status: "ERROR", mensaje: "Ya existe un trabajador con esta cédula." };
    }
  }

  // Insertar nueva fila (respetando el orden de tus columnas)
  sheetTrab.appendRow([
    "",               // Columna A (vacía o ID interno)
    nombre,           // B: Nombre
    cedula,           // C: Cédula
    cargo,            // D: Cargo
    fechaIngreso,     // E: Fecha Ingreso
    sueldoBase,       // F: Sueldo Base
    ayudaFamiliar,    // G: Ayuda Familiar
    frecuencia,       // H: Frecuencia
    "ACTIVO",         // I: Estado
    0,                // J: Deuda
    bonoAlimenticio,  // K: Bono Alimenticio
    "",               // L: Fecha Egreso
    "[]"              // M: Adicionales (JSON vacío)
  ]);

  return { status: "SUCCESS", exito: true, mensaje: "Trabajador registrado exitosamente." };
}

function darDeBajaTrabajador(payload) {
  var ss = obtenerSpreadsheet();
  var sheetTrab = ss.getSheetByName("NOMINA_PERSONAL");
  if (!sheetTrab) return { status: "ERROR", mensaje: "No existe NOMINA_PERSONAL" };

  var cedula = (payload.cedula || "").toString().replace(/[^0-9]/g, "");
  var fechaEgreso = (payload.fechaEgreso || "").toString().trim();

  if (cedula === "" || fechaEgreso === "") {
    return { status: "ERROR", mensaje: "Faltan datos para procesar la baja." };
  }

  var data = sheetTrab.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    var cedFila = (data[i][2] || data[i][0] || "").toString().replace(/[^0-9]/g, "");
    if (cedFila === cedula) {
      // Columna I (índice 8) = Estado | Columna L (índice 11) = Fecha Egreso
      sheetTrab.getRange(i + 1, 9).setValue("INACTIVO");
      sheetTrab.getRange(i + 1, 12).setValue(fechaEgreso);
      return { status: "SUCCESS", exito: true, mensaje: "Trabajador dado de baja correctamente." };
    }
  }

  return { status: "ERROR", mensaje: "Trabajador no encontrado." };
}

function corregirSaldosUSDTV11() {
  const hoja = SpreadsheetApp.getActiveSheet(); 
  if (!hoja.getName().toUpperCase().includes("HISTORIAL")) return;

  const ultimaFila = hoja.getLastRow();
  if (ultimaFila < 2) return;

  // Leemos de A a L
  const datos = hoja.getRange(2, 1, ultimaFila - 1, 12).getValues(); 
  let cambiados = 0;

  for (let i = 0; i < datos.length; i++) {
    let tipo = datos[i][2] ? datos[i][2].toString().toUpperCase() : ""; // C
    let origen = datos[i][3] ? datos[i][3].toString().toUpperCase() : ""; // D
    let destino = datos[i][4] ? datos[i][4].toString().toUpperCase() : ""; // E
    let monto = Number(datos[i][5]) || 0; // F
    let moneda = datos[i][6] ? datos[i][6].toString().toUpperCase() : ""; // G
    let tasaUsdt = Number(datos[i][11]) || 0; // L

    // Si es un INGRESO o EGRESO, y toca la cuenta USDT, pero está guardado como BS
    if ((tipo === "INGRESO" || tipo === "EGRESO") && 
        (origen.includes("USDT") || destino.includes("USDT")) && 
        moneda === "BS") {
      
      // Si hay una tasa válida, convertimos el monto a USDT real
      if (tasaUsdt > 0) {
        let montoEnUSDT = monto / tasaUsdt;
        
        // Redondeamos a 2 decimales
        datos[i][5] = Math.round(montoEnUSDT * 100) / 100; // MONTO (F)
        datos[i][6] = "USDT"; // MONEDA (G)
        
        cambiados++;
      }
    }
  }

  if (cambiados > 0) {
    // Escribimos solo F, G (MONTO y MONEDA)
    let resultadosFG = [];
    for (let i = 0; i < datos.length; i++) {
      resultadosFG.push([datos[i][5], datos[i][6]]); 
    }
    hoja.getRange(2, 6, resultadosFG.length, 2).setValues(resultadosFG);
    SpreadsheetApp.getUi().alert(`✅ Éxito. Se corrigieron ${cambiados} operaciones de USDT que estaban guardadas como Bs.`);
  } else {
    SpreadsheetApp.getUi().alert("No se encontraron operaciones de USDT con montos en Bs.");
  }
}
function TEST_RegistrarOperacion() {
  var payload = {
    tipoOperacion: "EGRESO",
    categoria: "GASTOS_PERSONALES",
    concepto: "Prueba de error",
    montoBsPagado: 10,
    cuentaSalida: "Caja Efectivo Bs",
    moneda: "BS",
    tasaUSD: 1066.00,
    tasaUSDT: 1140.00,
    cuentasDesglose: [
      { cuenta: "Caja Efectivo Bs", monto: 10, moneda: "BS", montoBs: 10 }
    ],
    comisionBs: 0,
    metodoPago: "EFECTIVO",
    fechaOperacion: Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd")
  };
  
  try {
    var res = registrarOperacion(payload);
    Logger.log("✅ RESULTADO OK: " + JSON.stringify(res));
  } catch (error) {
    Logger.log("❌ ERROR CAPTURADO: " + error.toString());
    Logger.log("❌ LÍNEA DEL ERROR: " + error.stack);
  }
}
function testHasLock() {
  var lock = LockService.getScriptLock();
  Logger.log("1. Antes de lock: " + lock.hasLock());
  lock.waitLock(10000);
  Logger.log("2. Después de lock: " + lock.hasLock());
  Logger.log("3. En wrapper: " + lock.hasLock());
  lock.releaseLock();
  Logger.log("4. Después de release: " + lock.hasLock());
}

function migrarAuditLogConciliacion() {
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("AUDIT_LOG");
  
  if (!sheet) {
    sheet = ss.insertSheet("AUDIT_LOG");
    sheet.appendRow([
      "timestamp", "accion", "idempotenciaKey", "idTxOriginal", "idTxIntentado", "detalle",
      "monto_diff", "cuenta", "estado_conciliacion", "moneda"
    ]);
    sheet.getRange(1, 1, 1, 10).setFontWeight("bold");
    Logger.log("✅ AUDIT_LOG creado con 10 columnas");
    return;
  }
  
  var headers = sheet.getRange(1, 1, 1, 10).getValues()[0];
  var nuevasCols = [
    { idx: 7,  nombre: "monto_diff" },
    { idx: 8,  nombre: "cuenta" },
    { idx: 9,  nombre: "estado_conciliacion" },
    { idx: 10, nombre: "moneda" }
  ];
  
  for (var i = 0; i < nuevasCols.length; i++) {
    var col = nuevasCols[i];
    if (!headers[col.idx - 1]) {
      sheet.getRange(1, col.idx).setValue(col.nombre).setFontWeight("bold");
    }
  }
  Logger.log("✅ AUDIT_LOG extendido a 10 columnas");
}

// ═══════════════════════════════════════════════════════════════════
// A3 — HELPERS DE CONCILIACIÓN
// ═══════════════════════════════════════════════════════════════════

function _getConfigConciliacion() {
  var props = PropertiesService.getScriptProperties();
  return {
    cap:      parseFloat(props.getProperty("CONCILIACION_UMBRAL_TOPE")     || "10000"),
    revision: parseFloat(props.getProperty("CONCILIACION_UMBRAL_REVISION") || "1000")
  };
}

function _calcularUmbralEfectivo(saldoSistemaBs) {
  var cfg = _getConfigConciliacion();
  var umbralAbs = 50.0;
  var umbralRel = Math.abs(saldoSistemaBs) * 0.001;
  return Math.min(Math.max(umbralAbs, umbralRel), cfg.cap);
}

function _clasificarDiferencias(diferencias, monedas, tasaUSD, tasaUSDT) {
  var cfg = _getConfigConciliacion();
  var autoAjustables = [];
  var incidentes = [];
  
  for (var i = 0; i < diferencias.length; i++) {
    var d = diferencias[i];
    var moneda = monedas[d.cuenta] || "Bs";
    var tasaConv = 1;
    if (moneda === "$" && tasaUSD > 0) tasaConv = tasaUSD;
    else if (moneda === "₮" && tasaUSDT > 0) tasaConv = tasaUSDT;
    
    var saldoSistemaBs = Math.abs(d.enSistema) * tasaConv;
    var diffBs = Math.abs(d.diferencia) * tasaConv;
    var umbralEfectivoBs = _calcularUmbralEfectivo(saldoSistemaBs);
    
    var item = {
      cuenta: d.cuenta,
      enSistema: d.enSistema,
      enReal: d.enReal,
      diferencia: d.diferencia,
      moneda: moneda,
      diffBs: diffBs,
      umbralEfectivoBs: umbralEfectivoBs,
      requiereRevision: diffBs > cfg.revision
    };
    
    if (diffBs <= umbralEfectivoBs) {
      autoAjustables.push(item);
    } else {
      incidentes.push(item);
    }
  }
  return { autoAjustables: autoAjustables, incidentes: incidentes };
}

function _conciliacionYaProcesada(idempotenciaKey) {
  if (!idempotenciaKey) return null;
  var ss = obtenerSpreadsheet();
  var sheet = ss.getSheetByName("AUDIT_LOG");
  if (!sheet) return null;
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  
  var data = sheet.getRange(2, 1, lastRow - 1, 10).getValues();
  for (var i = 0; i < data.length; i++) {
    var keyFila = data[i][2] ? data[i][2].toString().trim() : "";
    if (keyFila !== idempotenciaKey) continue;
    var accion = data[i][1] ? data[i][1].toString() : "";
    if (accion.indexOf("CONCILIACION") === -1 && accion.indexOf("AUTO_AJUSTE") === -1) continue;
    return {
      accion: accion,
      estado: data[i][8] ? data[i][8].toString() : "",
      cuenta: data[i][7] ? data[i][7].toString() : "",
      montoDiff: data[i][6] || 0,
      moneda: data[i][9] ? data[i][9].toString() : ""
    };
  }
  return null;
}

function _registrarIncidenteAUDIT(incidente, idempotenciaKey) {
  try {
    var ss = obtenerSpreadsheet();
    var sheet = ss.getSheetByName("AUDIT_LOG");
    if (!sheet) return;
    sheet.appendRow([
      new Date(),
      "INCIDENTE_CONCILIACION",
      idempotenciaKey,
      "", "",
      "Diferencia " + incidente.diferencia.toFixed(2) + " " + incidente.moneda +
        " excede umbral " + incidente.umbralEfectivoBs.toFixed(2) + " Bs",
      incidente.diferencia,
      incidente.cuenta,
      "INCIDENTE_PENDIENTE",
      incidente.moneda
    ]);
  } catch (e) { Logger.log("Error AUDIT_LOG incidente: " + e); }
}

function _registrarAutoAjusteAUDIT(auto, idempotenciaKey, idTx) {
  try {
    var ss = obtenerSpreadsheet();
    var sheet = ss.getSheetByName("AUDIT_LOG");
    if (!sheet) return;
    var estado = auto.requiereRevision ? "AUTO_AJUSTADO_REVISAR" : "AUTO_AJUSTADO";
    sheet.appendRow([
      new Date(),
      "AUTO_AJUSTE_CONCILIACION",
      idempotenciaKey,
      idTx, "",
      "Diferencia " + auto.diferencia.toFixed(2) + " " + auto.moneda +
        " dentro de umbral " + auto.umbralEfectivoBs.toFixed(2) + " Bs",
      auto.diferencia,
      auto.cuenta,
      estado,
      auto.moneda
    ]);
  } catch (e) { Logger.log("Error AUDIT_LOG auto-ajuste: " + e); }
}

function auditarIntegridadSaldos(dryRun) {
  if (dryRun === undefined) dryRun = true;

  var ss = obtenerSpreadsheet();
  var sheetSaldos = ss.getSheetByName("SALDOS");
  var sheetHist = ss.getSheetByName("HISTORIAL");

  if (!sheetSaldos || !sheetHist) {
    return { status: "ERROR", mensaje: "Faltan pestañas SALDOS o HISTORIAL" };
  }

  var saldosSistema = {};
  var lastS = sheetSaldos.getLastRow();
  if (lastS >= 2) {
    var dataS = sheetSaldos.getRange(2, 1, lastS - 1, 2).getValues();
    for (var i = 0; i < dataS.length; i++) {
      var cta = dataS[i][0] ? dataS[i][0].toString().trim() : "";
      if (cta) saldosSistema[cta] = _r2(limpiarNumero(dataS[i][1]));
    }
  }

  var saldosTeoricos = {};
  for (var c in saldosSistema) {
    saldosTeoricos[c] = 0;
  }

  var lastH = sheetHist.getLastRow();
  if (lastH >= 2) {
    var dataH = sheetHist.getRange(2, 1, lastH - 1, 16).getValues();
    for (var j = 0; j < dataH.length; j++) {
      var row = dataH[j];
      var idTx = row[0] ? row[0].toString().trim().toUpperCase() : "";
      if (idTx.indexOf("TX-") !== 0) continue;

      var tipo = row[2] ? row[2].toString().toUpperCase() : "";
      var origen = row[3] ? row[3].toString().trim() : "";
      var destino = row[4] ? row[4].toString().trim() : "";
      var monto = _r2(limpiarNumero(row[5]));
      var moneda = row[6] ? row[6].toString().toUpperCase().trim() : "BS";
      var montoBs = _r2(limpiarNumero(row[7]));
      var comision = _r2(limpiarNumero(row[8]));
      var concepto = row[9] ? row[9].toString() : "";
      var tasa = _r2(limpiarNumero(row[10]));

      var mov = {
        tipo: tipo,
        origen: origen,
        destino: destino,
        monto: monto,
        moneda: moneda,
        montoNeto: montoBs,
        comision: comision,
        concepto: concepto,
        tasa: tasa,
        tasaUSD: tasa,
        tasaUSDT: _r2(limpiarNumero(row[11]))
      };

      var deltas = _obtenerCuentasDeMovimiento(mov);
      for (var k = 0; k < deltas.length; k++) {
        var itemDelta = deltas[k];
        var ctaKey = itemDelta.cuenta;
        if (!ctaKey) continue;

        var ctaEncontrada = null;
        var keyCleanBuscada = ctaKey.toUpperCase().replace(/[_ ]/g, "");
        for (var cNombre in saldosTeoricos) {
          if (cNombre.toUpperCase().replace(/[_ ]/g, "") === keyCleanBuscada) {
            ctaEncontrada = cNombre;
            break;
          }
        }

        if (!ctaEncontrada) {
          ctaEncontrada = ctaKey;
          saldosTeoricos[ctaEncontrada] = 0;
        }

        saldosTeoricos[ctaEncontrada] = _r2(saldosTeoricos[ctaEncontrada] + itemDelta.delta);
      }
    }
  }

  var discrepancias = [];
  var todasCuentasMap = {};
  for (var c1 in saldosSistema) todasCuentasMap[c1] = true;
  for (var c2 in saldosTeoricos) todasCuentasMap[c2] = true;

  for (var ctaNombre in todasCuentasMap) {
    var sSis = saldosSistema[ctaNombre] !== undefined ? saldosSistema[ctaNombre] : 0;
    var sTeor = saldosTeoricos[ctaNombre] !== undefined ? _r2(saldosTeoricos[ctaNombre]) : 0;
    var diff = _r2(sSis - sTeor);

    if (Math.abs(diff) > 0.01) {
      discrepancias.push({
        cuenta: ctaNombre,
        saldoSistema: sSis,
        saldoTeorico: sTeor,
        diferencia: diff
      });
    }
  }

  var reporte = {
    status: discrepancias.length === 0 ? "SUCCESS" : "ALERTA_DISCREPANCIA",
    dryRun: true,
    discrepanciasCount: discrepancias.length,
    discrepancias: discrepancias,
    mensaje: discrepancias.length === 0
      ? "Auditoría de integridad de saldos: 0 discrepancias detectadas."
      : "ALERTA: Se detectaron " + discrepancias.length + " discrepancia(s)."
  };

  Logger.log(JSON.stringify(reporte));
  return reporte;
}
function _obtenerCuentasDeMovimiento(mov) {
  var tipo = (mov.tipo || "").toUpperCase();
  var deltas = [];

  if (tipo.indexOf("COMPRA_DIVISA") === 0) {
    var origen = mov.origen;
    var destino = mov.destino;
    var montoOrig = _r2(mov.monto);
    var tasa = _r2(mov.tasaUSD || mov.tasa || 0);

    var montoDivisa = 0;
    var matchDiv = (mov.concepto || "").match(/Compra\s+([\d.,]+)/i) || (mov.concepto || "").match(/([\d.,]+)\s+([A-Z]+)\s+a\s+tasa/i);
    if (matchDiv) {
      montoDivisa = _r2(limpiarNumero(matchDiv[1]));
    } else if (tasa > 0) {
      montoDivisa = _r2(montoOrig / tasa);
    }

    if (origen) deltas.push({ cuenta: origen, delta: -montoOrig });
    if (destino && montoDivisa > 0) deltas.push({ cuenta: destino, delta: +montoDivisa });
    return deltas;
  }

  if (tipo.indexOf("CIERRE_POS") === 0 || tipo.indexOf("CIERRE_PAGO_MOVIL") === 0 || tipo.indexOf("CIERRE") === 0) {
    if (mov.destino) {
      deltas.push({ cuenta: mov.destino, delta: +_r2(mov.monto) });
    }
    return deltas;
  }

  if (tipo.indexOf("GASTO") === 0 || tipo.indexOf("EGRESO") === 0 || tipo.indexOf("CARGO") === 0 || tipo.indexOf("FALTANTE") === 0 || tipo.indexOf("PAGO_NOMINA") === 0 || tipo.indexOf("LIQUIDACION") === 0 || tipo.indexOf("PRESTAMO") === 0) {
    var montoTotal = _r2(mov.monto);
    var comisionTotal = _r2(mov.comision || 0);
    if (mov.origen && mov.origen !== "VARIAS" && mov.origen !== "Gastos Bancarios") {
      var ctaInfo = buscarCuenta(mov.origen);
      var comApl = comisionTotal;
      if (ctaInfo.moneda === "USD" && mov.tasaUSD > 0) comApl = comApl / mov.tasaUSD;
      else if (ctaInfo.moneda === "USDT" && mov.tasaUSDT > 0) comApl = comApl / mov.tasaUSDT;
      deltas.push({ cuenta: mov.origen, delta: -_r2(montoTotal + comApl) });
    }
    if (tipo.indexOf("GASTO") === 0 && mov.origen === "Gastos Bancarios") {
      deltas.push({ cuenta: "Gastos Bancarios", delta: +montoTotal });
    }
    return deltas;
  }

  if (tipo.indexOf("INGRESO") === 0 || tipo.indexOf("SOBRANTE") === 0) {
    if (mov.destino && mov.destino !== "VARIAS") {
      deltas.push({ cuenta: mov.destino, delta: +_r2(mov.monto) });
    }
    return deltas;
  }

  if (tipo.indexOf("TRASPASO") === 0) {
    var matchE = (mov.concepto || "").match(/Enviado:\s*([\d.,]+)/i);
    var matchR = (mov.concepto || "").match(/Recibido:\s*([\d.,]+)/i);
    var matchC = (mov.concepto || "").match(/Com:\s*([\d.,]+)/i);

    var enviado = matchE ? _r2(limpiarNumero(matchE[1])) : _r2(mov.monto);
    var recibido = matchR ? _r2(limpiarNumero(matchR[1])) : _r2(mov.montoNeto > 0 ? mov.montoNeto : mov.monto);
    var comision = matchC ? _r2(limpiarNumero(matchC[1])) : _r2(mov.comision || 0);

    if (mov.origen) deltas.push({ cuenta: mov.origen, delta: -_r2(enviado + comision) });
    if (mov.destino) deltas.push({ cuenta: mov.destino, delta: +recibido });
    return deltas;
  }

  return deltas;
}
// ============================================================================
// SCRIPT DE PREPARACIÓN - PASO 1 Y 2
// Ejecutar UNA SOLA VEZ desde el editor de Apps Script.
// Crea: Backup de HISTORIAL + Hoja CONFIG_CUENTAS + Hoja TIPOS_OPERACION
// No modifica datos existentes. No toca la app.
// ============================================================================

function PASO_1_Y_2_PREPARAR_SISTEMA() {
  var ss = obtenerSpreadsheet();
  var fechaHoy = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd_HHmmss");
  var log = [];

  // ---------- PASO 1: BACKUP DE HISTORIAL ----------
  var sheetHist = ss.getSheetByName("HISTORIAL");
  if (!sheetHist) {
    return { status: "ERROR", mensaje: "No existe la hoja HISTORIAL. Abortado." };
  }

  var nombreBackup = "HISTORIAL_BACKUP_" + fechaHoy;
  // Evitar duplicar si ya existe
  if (ss.getSheetByName(nombreBackup)) {
    log.push("⚠️ Ya existía " + nombreBackup + " (no se duplica).");
  } else {
    var copia = sheetHist.copyTo(ss);
    copia.setName(nombreBackup);
    log.push("✅ Backup creado: " + nombreBackup + " (" + sheetHist.getLastRow() + " filas).");
  }

  // ---------- PASO 2A: HOJA CONFIG_CUENTAS ----------
  var sheetCuentas = ss.getSheetByName("CONFIG_CUENTAS");
  if (!sheetCuentas) {
    sheetCuentas = ss.insertSheet("CONFIG_CUENTAS");
    sheetCuentas.appendRow([
      "ID_CUENTA", "NOMBRE_ACTUAL", "TIPO", "MONEDA", "ACTIVA", "NOTAS"
    ]);

    var cuentas = [
      ["CTA-01", "BNC",              "BANCO",  "BS",   "SI", ""],
      ["CTA-02", "BBVA",             "BANCO",  "BS",   "SI", ""],
      ["CTA-03", "Banesco",          "BANCO",  "BS",   "SI", ""],
      ["CTA-04", "Bancamiga",        "BANCO",  "BS",   "SI", ""],
      ["CTA-05", "BDV",              "BANCO",  "BS",   "SI", ""],
      ["CTA-06", "Caja Efectivo Bs", "CAJA",   "BS",   "SI", ""],
      ["CTA-07", "Efectivo USD",     "CAJA",   "USD",  "SI", ""],
      ["CTA-08", "USDT",             "CRIPTO", "USDT", "SI", ""]
    ];

    sheetCuentas.getRange(2, 1, cuentas.length, 6).setValues(cuentas);
    sheetCuentas.getRange(1, 1, 1, 6).setFontWeight("bold");
    sheetCuentas.setFrozenRows(1);
    log.push("✅ Hoja CONFIG_CUENTAS creada con " + cuentas.length + " cuentas.");
  } else {
    log.push("⚠️ Ya existía CONFIG_CUENTAS (no se sobrescribe).");
  }

  // ---------- PASO 2B: HOJA TIPOS_OPERACION ----------
  var sheetTipos = ss.getSheetByName("TIPOS_OPERACION");
  if (!sheetTipos) {
    sheetTipos = ss.insertSheet("TIPOS_OPERACION");
    sheetTipos.appendRow([
      "ID_TIPO", "NOMBRE_TIPO", "NATURALEZA", "AFECTA_SALDO", "NOTAS"
    ]);

    var tipos = [
      ["T-01", "VENTA_POS",            "INGRESO", "SI", "Entrada por punto de venta"],
      ["T-02", "VENTA_PAGO_MOVIL",     "INGRESO", "SI", "Entrada por pago móvil"],
      ["T-03", "COBRO_CLIENTE",        "INGRESO", "SI", "Cliente paga deuda"],
      ["T-04", "DEVOLUCION",           "INGRESO", "SI", "Reverso de egreso"],
      ["T-05", "TRASPASO",             "NEUTRO",  "SI", "Mueve entre cuentas propias"],
      ["T-06", "COMPRA_DIVISA",        "NEUTRO",  "SI", "Cambio de moneda"],
      ["T-07", "AJUSTE",               "NEUTRO",  "SI", "Cuadre de saldo"],
      ["T-08", "PAGO_PROVEEDOR",       "EGRESO",  "SI", "Pago de mercancía"],
      ["T-09", "PAGO_NOMINA",          "EGRESO",  "SI", "Pago de personal"],
      ["T-10", "PRESTAMO_TRABAJADOR",  "EGRESO",  "SI", "Préstamo a empleado"],
      ["T-11", "GASTO_OPERATIVO",      "EGRESO",  "SI", "Luz, agua, alquiler"],
      ["T-12", "PAGO_SERVICIOS",       "EGRESO",  "SI", "Tigo, Seniat, etc."],
      ["T-13", "COMISION_BANCARIA",    "EGRESO",  "SI", "Comisiones de banco"],
      ["T-14", "FALTANTE_CAJA",        "EGRESO",  "NO", "Faltantes en cierre (auditoría)"]
    ];

    sheetTipos.getRange(2, 1, tipos.length, 5).setValues(tipos);
    sheetTipos.getRange(1, 1, 1, 5).setFontWeight("bold");
    sheetTipos.setFrozenRows(1);
    log.push("✅ Hoja TIPOS_OPERACION creada con " + tipos.length + " tipos.");
  } else {
    log.push("⚠️ Ya existía TIPOS_OPERACION (no se sobrescribe).");
  }

  // ---------- REPORTE ----------
  var reporte = "RESULTADO:\n" + log.join("\n");
  Logger.log(reporte);
  return { status: "SUCCESS", mensaje: reporte, detalle: log };
}

// ============================================================================
// SCRIPT DE MIGRACIÓN - PASO 3
// Ejecutar UNA SOLA VEZ. Agrega 3 columnas al HISTORIAL y las llena.
// No modifica ni borra columnas existentes.
// ============================================================================

function PASO_3_MIGRAR_HISTORIAL() {
  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  var sheetCuentas = ss.getSheetByName("CONFIG_CUENTAS");
  var sheetTipos = ss.getSheetByName("TIPOS_OPERACION");

  if (!sheetHist) return { status: "ERROR", mensaje: "No existe HISTORIAL" };
  if (!sheetCuentas) return { status: "ERROR", mensaje: "No existe CONFIG_CUENTAS" };
  if (!sheetTipos) return { status: "ERROR", mensaje: "No existe TIPOS_OPERACION" };

  // --- 1. Leer catálogos ---
  var cuentasData = sheetCuentas.getDataRange().getValues(); // [ID, NOMBRE, TIPO, MONEDA, ACTIVA, NOTAS]
  var mapaCuentas = {};
  for (var i = 1; i < cuentasData.length; i++) {
    var nombre = (cuentasData[i][1] || "").toString().trim().toUpperCase();
    var id = (cuentasData[i][0] || "").toString().trim();
    if (nombre && id) mapaCuentas[nombre] = id;
  }

  var tiposData = sheetTipos.getDataRange().getValues(); // [ID, NOMBRE, NATURALEZA, AFECTA, NOTAS]
  var mapaTipos = {};
  for (var j = 1; j < tiposData.length; j++) {
    var nombreT = (tiposData[j][1] || "").toString().trim().toUpperCase();
    var idT = (tiposData[j][0] || "").toString().trim();
    if (nombreT && idT) mapaTipos[nombreT] = idT;
  }

  // --- 2. Detectar columnas nuevas ---
  var lastCol = sheetHist.getLastColumn();
  var headers = sheetHist.getRange(1, 1, 1, lastCol).getValues()[0];
  
  var colCuentaOrigen = -1, colCuentaDestino = -1, colTipoOpId = -1;
  
  for (var h = 0; h < headers.length; h++) {
    var hh = (headers[h] || "").toString().trim().toUpperCase();
    if (hh === "CUENTA_ID_ORIGEN") colCuentaOrigen = h + 1;
    if (hh === "CUENTA_ID_DESTINO") colCuentaDestino = h + 1;
    if (hh === "TIPO_OPERACION_ID") colTipoOpId = h + 1;
  }

  // --- 3. Crear columnas si no existen ---
  var nextCol = lastCol + 1;
  if (colCuentaOrigen === -1) {
    sheetHist.getRange(1, nextCol).setValue("CUENTA_ID_ORIGEN");
    colCuentaOrigen = nextCol; nextCol++;
  }
  if (colCuentaDestino === -1) {
    sheetHist.getRange(1, nextCol).setValue("CUENTA_ID_DESTINO");
    colCuentaDestino = nextCol; nextCol++;
  }
  if (colTipoOpId === -1) {
    sheetHist.getRange(1, nextCol).setValue("TIPO_OPERACION_ID");
    colTipoOpId = nextCol; nextCol++;
  }

  // Estilo de encabezados
  sheetHist.getRange(1, colCuentaOrigen, 1, 3).setFontWeight("bold").setBackground("#FFF2CC");

  // --- 4. Migrar fila por fila ---
  var lastRow = sheetHist.getLastRow();
  if (lastRow < 2) return { status: "SUCCESS", mensaje: "HISTORIAL vacío." };

  // Leer columnas clave: ID(1), TIPO(3), ORIGEN(4), DESTINO(5)
  var rangoLectura = sheetHist.getRange(2, 1, lastRow - 1, 5).getValues();

  var resultadosCuentaO = [];
  var resultadosCuentaD = [];
  var resultadosTipoOp = [];

  var contCuentaO = 0, contCuentaD = 0, contTipoOp = 0;
  var revCuentaO = 0, revCuentaD = 0, revTipoOp = 0;

  // Función auxiliar para limpiar texto
  var limpiar = function(txt) {
    return (txt || "").toString().toUpperCase().trim()
      .replace(/\s+/g, " ")
      .replace(/[|]/g, "")
      .replace(/\[.*?\]/g, "");
  };

  for (var r = 0; r < rangoLectura.length; r++) {
    var fila = rangoLectura[r];
    var idTx = (fila[0] || "").toString().trim();
    var tipo = (fila[2] || "").toString().toUpperCase();
    var origenRaw = (fila[3] || "").toString();
    var destinoRaw = (fila[4] || "").toString();

    // --- Clasificar ORIGEN ---
    var idOrigen = "";
    var origenClean = limpiar(origenRaw);
    
    // Buscar coincidencia exacta primero
    if (mapaCuentas[origenClean]) {
      idOrigen = mapaCuentas[origenClean];
    } else {
      // Buscar coincidencia parcial (ej. "Bancamiga | BBVA" contiene "BANCAMIGA")
      for (var nombreC in mapaCuentas) {
        if (origenClean.indexOf(nombreC) !== -1) {
          idOrigen = mapaCuentas[nombreC];
          break;
        }
      }
    }

    if (idOrigen === "") {
      // Si el origen es un concepto (Cierre Jornada, PERSONAL, VENTAS/COBROS) y el destino es una cuenta real, asignar al destino
      if (tipo.indexOf("CIERRE") !== -1 || origenClean === "CIERRE JORNADA") {
        idOrigen = "N/A"; // El origen real está en destino
      } else {
        idOrigen = "REVISAR";
        revCuentaO++;
      }
    } else {
      contCuentaO++;
    }

    // --- Clasificar DESTINO ---
    var idDestino = "";
    var destinoClean = limpiar(destinoRaw);
    
    if (mapaCuentas[destinoClean]) {
      idDestino = mapaCuentas[destinoClean];
    } else {
      for (var nombreD in mapaCuentas) {
        if (destinoClean.indexOf(nombreD) !== -1) {
          idDestino = mapaCuentas[nombreD];
          break;
        }
      }
    }

    if (idDestino === "") {
      // Si el destino es un proveedor (POLLO, DIALCA) o categoría (VENTAS/COBROS)
      if (tipo.indexOf("CIERRE") !== -1 || tipo.indexOf("INGRESO") !== -1 || tipo.indexOf("TRASPASO") !== -1) {
         // En estos casos el destino debería ser una cuenta, si no se encontró es un texto sucio
         idDestino = "REVISAR";
         revCuentaD++;
      } else {
         // EGRESO con destino proveedor (POLLO). El origen ya es la cuenta real.
         idDestino = "N/A"; 
      }
    } else {
      contCuentaD++;
    }

    // --- Clasificar TIPO_OPERACION ---
    var idTipoOp = "";
    var tipoUpper = tipo;
    
    // Buscar coincidencia en el catálogo
    if (mapaTipos[tipoUpper]) {
      idTipoOp = mapaTipos[tipoUpper];
      contTipoOp++;
    } else {
      // Mapeos especiales (traducción de lo viejo a lo nuevo)
      if (tipoUpper.indexOf("CIERRE_POS") === 0) idTipoOp = mapaTipos["VENTA_POS"] || "REVISAR";
      else if (tipoUpper.indexOf("CIERRE_PAGO_MOVIL") === 0) idTipoOp = mapaTipos["VENTA_PAGO_MOVIL"] || "REVISAR";
      else if (tipoUpper.indexOf("EGRESO") !== -1 || tipoUpper.indexOf("GASTO") !== -1) idTipoOp = mapaTipos["GASTO_OPERATIVO"] || "REVISAR"; // Por defecto
      else if (tipoUpper.indexOf("INGRESO") !== -1 || tipoUpper.indexOf("SOBRANTE") !== -1) idTipoOp = mapaTipos["COBRO_CLIENTE"] || "REVISAR"; // Por defecto
      else if (tipoUpper.indexOf("COMPRA_DIVISA") === 0) idTipoOp = mapaTipos["COMPRA_DIVISA"] || "REVISAR";
      else if (tipoUpper.indexOf("TRASPASO") === 0) idTipoOp = mapaTipos["TRASPASO"] || "REVISAR";
      
      if (idTipoOp === "" || idTipoOp === "REVISAR") {
        idTipoOp = "REVISAR";
        revTipoOp++;
      } else {
        contTipoOp++;
      }
    }

    resultadosCuentaO.push([idOrigen]);
    resultadosCuentaD.push([idDestino]);
    resultadosTipoOp.push([idTipoOp]);
  }

  // --- 5. Escribir resultados en las columnas nuevas ---
  if (resultadosCuentaO.length > 0) {
    sheetHist.getRange(2, colCuentaOrigen, resultadosCuentaO.length, 1).setValues(resultadosCuentaO);
    sheetHist.getRange(2, colCuentaDestino, resultadosCuentaD.length, 1).setValues(resultadosCuentaD);
    sheetHist.getRange(2, colTipoOpId, resultadosTipoOp.length, 1).setValues(resultadosTipoOp);
  }

  var reporte = "RESULTADO:\n" +
    "Total filas procesadas: " + rangoLectura.length + "\n" +
    "--- ORIGEN ---\n" +
    "Clasificados OK: " + contCuentaO + "\n" +
    "Marcados REVISAR: " + revCuentaO + "\n" +
    "--- DESTINO ---\n" +
    "Clasificados OK: " + contCuentaD + "\n" +
    "Marcados REVISAR: " + revCuentaD + "\n" +
    "--- TIPO OPERACIÓN ---\n" +
    "Clasificados OK: " + contTipoOp + "\n" +
    "Marcados REVISAR: " + revTipoOp + "\n" +
    "Revisa las celdas que digan REVISAR para corregirlas manualmente.";

  Logger.log(reporte);
  return { status: "SUCCESS", mensaje: reporte };
}

// ============================================================================
// SCRIPT DE DIAGNÓSTICO - PASO 4
// Solo LEE y REPORTA. No modifica nada.
// Ejecutar: PASO_4_DIAGNOSTICO_REVISAR
// ============================================================================

function PASO_4_DIAGNOSTICO_REVISAR() {
  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  if (!sheetHist) return { status: "ERROR", mensaje: "No existe HISTORIAL" };

  var lastRow = sheetHist.getLastRow();
  var lastCol = sheetHist.getLastColumn();
  var headers = sheetHist.getRange(1, 1, 1, lastCol).getValues()[0];

  var colOrigen = -1, colDestino = -1, colCuentaO = -1, colCuentaD = -1;

  for (var h = 0; h < headers.length; h++) {
    var hh = (headers[h] || "").toString().trim().toUpperCase();
    if (hh === "ORIGEN") colOrigen = h + 1;
    if (hh === "DESTINO") colDestino = h + 1;
    if (hh === "CUENTA_ID_ORIGEN") colCuentaO = h + 1;
    if (hh === "CUENTA_ID_DESTINO") colCuentaD = h + 1;
  }

  if (colOrigen === -1 || colCuentaO === -1) {
    return { status: "ERROR", mensaje: "Faltan columnas ORIGEN o CUENTA_ID_ORIGEN." };
  }

  var data = sheetHist.getRange(2, 1, lastRow - 1, Math.max(colOrigen, colCuentaO)).getValues();
  var conteoOrigen = {};
  var conteoDestino = {};

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var origenTexto = (row[colOrigen - 1] || "").toString().trim();
    var idOrigen = (row[colCuentaO - 1] || "").toString().trim();

    if (idOrigen === "REVISAR" || idOrigen === "") {
      if (!conteoOrigen[origenTexto]) conteoOrigen[origenTexto] = 0;
      conteoOrigen[origenTexto]++;
    }
  }

  // Armar reporte ordenado por cantidad (descendente)
  var lista = [];
  for (var k in conteoOrigen) {
    lista.push({ texto: k, cantidad: conteoOrigen[k] });
  }
  lista.sort(function(a, b) { return b.cantidad - a.cantidad; });

  var reporte = "RESULTADO: ORÍGENES PENDIENTES DE REVISAR\n";
  reporte += "========================================\n";
  for (var l = 0; l < lista.length; l++) {
    reporte += lista[l].cantidad + " filas  |  Origen: '" + lista[l].texto + "'\n";
  }
  reporte += "\nTOTAL: " + lista.length + " textos distintos a revisar.";

  Logger.log(reporte);
  return { status: "SUCCESS", mensaje: reporte, lista: lista };
}

// ============================================================================
// SCRIPT DE LIMPIEZA - PASO 5
// Corrige los 4 patrones detectados. NO toca "VARIAS".
// Ejecutar: PASO_5_LIMPIAR_REVISAR
// ============================================================================

function PASO_5_LIMPIAR_REVISAR() {
  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  if (!sheetHist) return { status: "ERROR", mensaje: "No existe HISTORIAL" };

  var lastRow = sheetHist.getLastRow();
  var lastCol = sheetHist.getLastColumn();
  var headers = sheetHist.getRange(1, 1, 1, lastCol).getValues()[0];

  var colOrigen = -1, colCuentaO = -1;
  for (var h = 0; h < headers.length; h++) {
    var hh = (headers[h] || "").toString().trim().toUpperCase();
    if (hh === "ORIGEN") colOrigen = h + 1;
    if (hh === "CUENTA_ID_ORIGEN") colCuentaO = h + 1;
  }

  if (colOrigen === -1 || colCuentaO === -1) {
    return { status: "ERROR", mensaje: "Faltan columnas." };
  }

  var data = sheetHist.getRange(2, 1, lastRow - 1, Math.max(colOrigen, colCuentaO)).getValues();
  var cambios = [];

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var origenTexto = (row[colOrigen - 1] || "").toString().trim().toUpperCase();
    var idOrigen = (row[colCuentaO - 1] || "").toString().trim();

    if (idOrigen === "REVISAR" || idOrigen === "") {
      // Regla 1: VENTAS / COBROS -> N/A
      if (origenTexto === "VENTAS / COBROS") {
        cambios.push({ fila: i + 2, nuevo: "N/A" });
      }
      // Regla 2: PERSONAL -> N/A
      else if (origenTexto === "PERSONAL") {
        cambios.push({ fila: i + 2, nuevo: "N/A" });
      }
      // Regla 3: Gastos Bancarios -> N/A
      else if (origenTexto === "GASTOS BANCARIOS") {
        cambios.push({ fila: i + 2, nuevo: "N/A" });
      }
      // NOTA: VARIAS se queda como REVISAR a propósito.
    }
  }

  // Aplicar cambios
  for (var c = 0; c < cambios.length; c++) {
    sheetHist.getRange(cambios[c].fila, colCuentaO).setValue(cambios[c].nuevo);
  }

  var reporte = "RESULTADO LIMPIEZA:\n" +
    "Filas corregidas (VENTAS / COBROS, PERSONAL, Gastos Bancarios): " + cambios.length + "\n" +
    "Filas que se quedan en REVISAR (VARIAS): 29 (revisión manual)\n" +
    "Ejecución completada.";

  Logger.log(reporte);
  return { status: "SUCCESS", mensaje: reporte, corregidas: cambios.length };
}
// ============================================================================
// SCRIPT CORREGIDO - PASO 6: CREAR SALDOS HISTÓRICOS
// Corrige la lógica de comisiones.
// ============================================================================

function PASO_6_CREAR_SALDOS_HISTORICOS() {
  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  var sheetSaldos = ss.getSheetByName("SALDOS");
  var sheetCuentas = ss.getSheetByName("CONFIG_CUENTAS");
  
  // Fecha de corte
  var FECHA_CORTE = "2026-11-01"; 
  
  // 1. Cargar catálogo de cuentas (ID -> Nombre real)
  var mapaCuentas = {};
  var dataC = sheetCuentas.getDataRange().getValues();
  for (var c = 1; c < dataC.length; c++) {
    var nombre = (dataC[c][1] || "").toString().trim().toUpperCase();
    var id = (dataC[c][0] || "").toString().trim();
    if (nombre) mapaCuentas[nombre] = id;
  }

  // 2. Inicializar saldos actuales (desde la hoja SALDOS)
  var saldosActuales = {};
  var dataSaldos = sheetSaldos.getDataRange().getValues();
  for (var s = 1; s < dataSaldos.length; s++) {
    var nombreCuenta = (dataSaldos[s][0] || "").toString().trim().toUpperCase();
    var montoActual = limpiarNumero(dataSaldos[s][1]);
    if (nombreCuenta) {
      // Buscar el ID de la cuenta o usar el nombre como key
      var idCta = "N/A";
      for (var n in mapaCuentas) {
        if (nombreCuenta.indexOf(n) !== -1 || n.indexOf(nombreCuenta) !== -1) {
          idCta = mapaCuentas[n];
          break;
        }
      }
      saldosActuales[nombreCuenta] = { id: idCta, bs: montoActual, usd: 0, usdt: 0 };
    }
  }

  // 3. Leer HISTORIAL y retroceder desde hoy hasta FECHA_CORTE
  var lastRow = sheetHist.getLastRow();
  var lastCol = sheetHist.getLastColumn();
  var headers = sheetHist.getRange(1, 1, 1, lastCol).getValues()[0];
  
  // Mapeo de columnas (usando los nombres de la cabecera)
  var idx = {};
  for (var h = 0; h < headers.length; h++) {
    idx[(headers[h]||"").toString().trim().toUpperCase()] = h;
  }
  
  var dataHist = sheetHist.getRange(2, 1, lastRow - 1, lastCol).getValues();
  
  for (var r = 0; r < dataHist.length; r++) {
    var fila = dataHist[r];
    var idTx = (fila[idx["ID_TX"]] || "").toString().trim();
    if (idTx.indexOf("TX-") !== 0) continue; // Solo transacciones válidas

    // Fecha
    var fechaStr = "";
    var fRaw = fila[idx["FECHA_HORA"]];
    if (fRaw instanceof Date) {
      fechaStr = Utilities.formatDate(fRaw, "America/Caracas", "yyyy-MM-dd");
    } else if (fRaw) {
      fechaStr = fRaw.toString().substring(0, 10);
    }
    
    // Si la fecha es posterior al corte, hacemos el reverso
    if (fechaStr > FECHA_CORTE) {
      var tipoOp = (fila[idx["TIPO_OPERACION_ID"]] || "").toString().trim();
      var monto = limpiarNumero(fila[idx["MONTO"]]);
      var comision = limpiarNumero(fila[idx["COMISION_BS"]] || fila[idx["COMISION"]] || 0);
      
      var cuentaOrigen = (fila[idx["ORIGEN"]] || "").toString().trim().toUpperCase();
      var cuentaDestino = (fila[idx["DESTINO"]] || "").toString().trim().toUpperCase();
      
      // Si es un movimiento de dinero, actualizamos los saldos
      if (tipoOp.indexOf("T-08") === 0 || tipoOp.indexOf("T-09") === 0 || tipoOp.indexOf("T-10") === 0 || tipoOp.indexOf("T-11") === 0 || tipoOp.indexOf("T-12") === 0 || tipoOp.indexOf("T-13") === 0 || tipoOp.indexOf("T-14") === 0) {
        // EGRESOS: retrocedemos sumando al ORIGEN
        if (saldosActuales[cuentaOrigen]) {
          saldosActuales[cuentaOrigen].bs += (monto + comision);
        }
      } 
      else if (tipoOp.indexOf("T-01") === 0 || tipoOp.indexOf("T-02") === 0 || tipoOp.indexOf("T-03") === 0 || tipoOp.indexOf("T-04") === 0) {
        // INGRESOS: retrocedemos restando al DESTINO
        if (saldosActuales[cuentaDestino]) {
          saldosActuales[cuentaDestino].bs -= monto;
        }
      }
      else if (tipoOp.indexOf("T-05") === 0) {
        // TRASPASO: retrocedemos sumando al ORIGEN y restando al DESTINO (incluye comisión)
        if (saldosActuales[cuentaOrigen]) saldosActuales[cuentaOrigen].bs += (monto + comision);
        if (saldosActuales[cuentaDestino]) saldosActuales[cuentaDestino].bs -= monto;
      }
      else if (tipoOp.indexOf("T-06") === 0) {
        // COMPRA_DIVISA: retrocedemos en BS al ORIGEN (incluye comisión) y en divisa al DESTINO
        var tasa = limpiarNumero(fila[idx["TASA_USD"]] || 1);
        if (saldosActuales[cuentaOrigen]) saldosActuales[cuentaOrigen].bs += (monto + comision);
        if (saldosActuales[cuentaDestino]) {
           if (cuentaDestino.indexOf("USD") !== -1) saldosActuales[cuentaDestino].usd -= (monto / tasa);
           else if (cuentaDestino.indexOf("USDT") !== -1) saldosActuales[cuentaDestino].usdt -= (monto / tasa);
        }
      }
    }
  }

  // 4. Crear/limpiar hoja SALDOS_HISTORICOS y escribir
  var sheetHistSaldos = ss.getSheetByName("SALDOS_HISTORICOS");
  if (!sheetHistSaldos) {
    sheetHistSaldos = ss.insertSheet("SALDOS_HISTORICOS");
    sheetHistSaldos.appendRow(["CUENTA_ID", "NOMBRE_CUENTA", "FECHA_CORTE", "SALDO_INICIAL_BS", "SALDO_INICIAL_USD", "SALDO_INICIAL_USDT"]);
    sheetHistSaldos.getRange(1, 1, 1, 6).setFontWeight("bold");
  } else {
    var lastR = sheetHistSaldos.getLastRow();
    if (lastR > 1) sheetHistSaldos.getRange(2, 1, lastR - 1, sheetHistSaldos.getLastColumn()).clearContent();
  }

  var fila = 2;
  for (var nombreCta in saldosActuales) {
    var sData = saldosActuales[nombreCta];
    sheetHistSaldos.getRange(fila, 1).setValue(sData.id);
    sheetHistSaldos.getRange(fila, 2).setValue(nombreCta);
    sheetHistSaldos.getRange(fila, 3).setValue(FECHA_CORTE);
    sheetHistSaldos.getRange(fila, 4).setValue(_r2(sData.bs));
    sheetHistSaldos.getRange(fila, 5).setValue(_r2(sData.usd));
    sheetHistSaldos.getRange(fila, 6).setValue(_r2(sData.usdt));
    fila++;
  }

  var reporte = "RESULTADO:\n" +
    "Fecha de corte: " + FECHA_CORTE + "\n" +
    "Cuentas procesadas: " + (fila - 2) + "\n" +
    "Revisa SALDOS_HISTORICOS para confirmar los montos.";

  Logger.log(reporte);
  return { status: "SUCCESS", mensaje: reporte };
}

// ============================================================================
// PASO 7: MOTOR DE CONSULTAS (ESTADO DE CUENTA POR RANGO)
// ============================================================================

function obtenerEstadoCuenta(payload) {
  if (!payload) payload = {};

  var cuentaId = (payload.cuentaId || payload.cuenta || "").toString().trim().toUpperCase();
  var fechaDesde = (payload.fechaDesde || "").toString().trim();
  var fechaHasta = (payload.fechaHasta || "").toString().trim();

  if (!cuentaId) return { status: "ERROR", mensaje: "Falta cuentaId" };
  if (!fechaDesde || !fechaHasta) return { status: "ERROR", mensaje: "Faltan fechas" };

  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  var sheetSaldosHist = ss.getSheetByName("SALDOS_HISTORICOS");
  var catalogo = _cargarCatalogoCuentas(ss);

  if (!sheetHist || !sheetSaldosHist || Object.keys(catalogo.porId).length === 0) {
    return { status: "ERROR", mensaje: "Faltan hojas necesarias (HISTORIAL, SALDOS_HISTORICOS o CONFIG_CUENTAS)" };
  }

  if (!catalogo.porId[cuentaId] && catalogo.nombreAId[cuentaId]) {
    cuentaId = catalogo.nombreAId[cuentaId];
  }
  if (!catalogo.porId[cuentaId]) {
    return { status: "ERROR", mensaje: "Cuenta no encontrada en el catálogo: " + cuentaId };
  }
  var nombreCuenta = catalogo.porId[cuentaId].nombre;
  var monedaCuenta = monedaDeCuenta(nombreCuenta);

  var saldoInicial = 0;
  var dataSH = sheetSaldosHist.getDataRange().getValues();
  for (var s = 1; s < dataSH.length; s++) {
    if ((dataSH[s][0] || "").toString().trim().toUpperCase() === cuentaId) {
      if (monedaCuenta === "USD") saldoInicial = limpiarNumero(dataSH[s][4]);
      else if (monedaCuenta === "USDT") saldoInicial = limpiarNumero(dataSH[s][5]);
      else saldoInicial = limpiarNumero(dataSH[s][3]);
      break;
    }
  }

  var lastRow = sheetHist.getLastRow();
  var lastCol = sheetHist.getLastColumn();
  var headers = sheetHist.getRange(1, 1, 1, lastCol).getValues()[0];

  var idx = {};
  for (var h = 0; h < headers.length; h++) {
    var hh = (headers[h] || "").toString().trim().toUpperCase();
    if (hh === "FECHA_HORA") idx["FECHA"] = h;
    if (hh === "ORIGEN") idx["ORIGEN_TXT"] = h;
    if (hh === "DESTINO") idx["DESTINO_TXT"] = h;
    if (hh === "TIPO_OPERACION_ID") idx["TIPO_OP"] = h;
    if (hh === "CUENTA_ID_ORIGEN") idx["CTA_O"] = h;
    if (hh === "CUENTA_ID_DESTINO") idx["CTA_D"] = h;
    if (hh === "MONTO") idx["MONTO"] = h;
    if (hh === "MONEDA") idx["MONEDA"] = h;
    if (hh === "COMISION_BS") idx["COMISION"] = h;
    if (hh === "CONCEPTO") idx["CONCEPTO"] = h;
    if (hh === "TIPO") idx["TIPO_LEGACY"] = h;
    if (hh === "TASA_USD") idx["TASA_USD"] = h;
    if (hh === "TASA_USDT") idx["TASA_USDT"] = h;
  }

  var dataHist = lastRow >= 2 ? sheetHist.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];
  var movimientos = [];
  var saldoCorriente = saldoInicial;
  var totalIngresos = 0;
  var totalEgresos = 0;

  dataHist.sort(function(a, b) {
    var fa = a[idx["FECHA"]] instanceof Date ? a[idx["FECHA"]].getTime() : new Date(a[idx["FECHA"]]).getTime();
    var fb = b[idx["FECHA"]] instanceof Date ? b[idx["FECHA"]].getTime() : new Date(b[idx["FECHA"]]).getTime();
    return fa - fb;
  });

  for (var r = 0; r < dataHist.length; r++) {
    var fila = dataHist[r];
    var idTx = (fila[0] || "").toString().trim();
    if (idTx.indexOf("TX-") !== 0) continue;

    var fechaStr = _normalizarFecha(fila[idx["FECHA"]], "America/Caracas");
    if (!fechaStr || fechaStr < fechaDesde || fechaStr > fechaHasta) continue;

    var ctaO = _resolverIdCuentaFila(idx["CTA_O"] !== undefined ? fila[idx["CTA_O"]] : "", fila[idx["ORIGEN_TXT"]], catalogo);
    var ctaD = _resolverIdCuentaFila(idx["CTA_D"] !== undefined ? fila[idx["CTA_D"]] : "", fila[idx["DESTINO_TXT"]], catalogo);

    var esOrigen = (ctaO === cuentaId);
    var esDestino = (ctaD === cuentaId);
    if (!esOrigen && !esDestino) continue;

    var tipoOp = idx["TIPO_OP"] !== undefined ? (fila[idx["TIPO_OP"]] || "").toString().trim().toUpperCase() : "";
    var tipoLegacy = (fila[idx["TIPO_LEGACY"]] || "").toString().trim().toUpperCase();
    var monto = limpiarNumero(fila[idx["MONTO"]]);
    var monedaFila = idx["MONEDA"] !== undefined ? (fila[idx["MONEDA"]] || "BS").toString().trim().toUpperCase() : "BS";
    var comision = limpiarNumero(fila[idx["COMISION"]] || 0);
    var concepto = (fila[idx["CONCEPTO"]] || "").toString().trim();

    if (monto <= 0 && comision <= 0) continue;

    var efectivo = 0;
    var signo = "";

    if (tipoLegacy.indexOf("COMPRA_DIVISA") === 0 && esDestino) {
      var mDiv = concepto.match(/Compra\s+([\d.,]+)/i);
      var montoDiv = mDiv ? limpiarNumero(mDiv[1]) : (monedaFila === monedaCuenta ? monto : 0);
      efectivo = montoDiv;
      saldoCorriente += montoDiv;
      totalIngresos += montoDiv;
      signo = "+";
    } else if (tipoLegacy.indexOf("TRASPASO") === 0) {
      if (esOrigen) {
        var mEnv = concepto.match(/Enviado:\s*([\d.,]+)/i);
        var mCom = concepto.match(/Com:\s*([\d.,]+)/i);
        var env = mEnv ? limpiarNumero(mEnv[1]) : monto;
        var comT = mCom ? limpiarNumero(mCom[1]) : comision;
        var debitoT = env + comT;
        efectivo = -debitoT;
        saldoCorriente -= debitoT;
        totalEgresos += debitoT;
        signo = "-";
      } else if (esDestino) {
        var mRec = concepto.match(/Recibido:\s*([\d.,]+)/i);
        var rec = mRec ? limpiarNumero(mRec[1]) : monto;
        efectivo = rec;
        saldoCorriente += rec;
        totalIngresos += rec;
        signo = "+";
      }
    } else if (esOrigen && tipoLegacy.indexOf("CIERRE") === -1) {
      var esNomina = (tipoLegacy.indexOf("PAGO_NOMINA") === 0 || tipoLegacy.indexOf("LIQUIDACION") === 0);
      var comApl = comision;
      if (monedaCuenta === "USD" && limpiarNumero(fila[idx["TASA_USD"]]) > 0) comApl = comision / limpiarNumero(fila[idx["TASA_USD"]]);
      else if (monedaCuenta === "USDT" && limpiarNumero(fila[idx["TASA_USDT"]]) > 0) comApl = comision / limpiarNumero(fila[idx["TASA_USDT"]]);
      var debito = esNomina ? monto : (monto + comApl);
      efectivo = -debito;
      saldoCorriente -= debito;
      totalEgresos += debito;
      signo = "-";
    } else if (esDestino) {
      efectivo = monto;
      saldoCorriente += monto;
      totalIngresos += monto;
      signo = "+";
    } else {
      continue;
    }

    movimientos.push({
      idTx: idTx,
      fecha: fechaStr,
      tipo: tipoLegacy || tipoOp,
      concepto: concepto,
      monto: _r2(Math.abs(efectivo)),
      comision: comision,
      efectivo: _r2(efectivo),
      signo: signo,
      saldoCorriente: _r2(saldoCorriente)
    });
  }

  return {
    status: "SUCCESS",
    cuentaId: cuentaId,
    nombreCuenta: nombreCuenta,
    moneda: monedaCuenta,
    fechaDesde: fechaDesde,
    fechaHasta: fechaHasta,
    saldoInicial: _r2(saldoInicial),
    totalIngresos: _r2(totalIngresos),
    totalEgresos: _r2(totalEgresos),
    saldoFinal: _r2(saldoCorriente),
    movimientos: movimientos
  };
}

// ============================================================================
// HELPER DE RESOLUCIÓN DE CUENTAS (SOPORTA ID Y NOMBRE LEGACY)
// ============================================================================

function _cargarCatalogoCuentas(ss) {
  var sheetCuentas = ss.getSheetByName("CONFIG_CUENTAS");
  var porId = {};
  var nombreAId = {};
  if (!sheetCuentas) return { porId: porId, nombreAId: nombreAId };

  var dataC = sheetCuentas.getDataRange().getValues();
  for (var c = 1; c < dataC.length; c++) {
    var id = (dataC[c][0] || "").toString().trim().toUpperCase();
    var nombre = (dataC[c][1] || "").toString().trim();
    if (id && nombre) {
      porId[id] = { id: id, nombre: nombre };
      nombreAId[nombre.toUpperCase()] = id;
    }
  }
  return { porId: porId, nombreAId: nombreAId };
}

function _resolverIdCuentaFila(idCol, textoCol, catalogo) {
  var idNorm = (idCol || "").toString().trim().toUpperCase();
  if (idNorm && catalogo.porId[idNorm]) return idNorm;

  var txtNorm = (textoCol || "").toString().trim().toUpperCase();
  if (!txtNorm) return "";
  if (catalogo.nombreAId[txtNorm]) return catalogo.nombreAId[txtNorm];

  for (var nom in catalogo.nombreAId) {
    if (txtNorm.indexOf(nom) !== -1) return catalogo.nombreAId[nom];
  }
  return "";
}

// ============================================================================
// PASO 7: MOTOR DE CONSULTAS (ESTADO DE CUENTA POR RANGO)
// ============================================================================

function obtenerEstadoCuenta(payload) {
  if (!payload) payload = {};

  var cuentaId = (payload.cuentaId || payload.cuenta || "").toString().trim().toUpperCase();
  var fechaDesde = (payload.fechaDesde || "").toString().trim();
  var fechaHasta = (payload.fechaHasta || "").toString().trim();

  if (!cuentaId) return { status: "ERROR", mensaje: "Falta cuentaId" };
  if (!fechaDesde || !fechaHasta) return { status: "ERROR", mensaje: "Faltan fechas" };

  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  var sheetSaldosHist = ss.getSheetByName("SALDOS_HISTORICOS");
  var catalogo = _cargarCatalogoCuentas(ss);

  if (!sheetHist || !sheetSaldosHist || Object.keys(catalogo.porId).length === 0) {
    return { status: "ERROR", mensaje: "Faltan hojas necesarias (HISTORIAL, SALDOS_HISTORICOS o CONFIG_CUENTAS)" };
  }

  // Permitir buscar tanto por CTA-XX como por nombre de cuenta
  if (!catalogo.porId[cuentaId] && catalogo.nombreAId[cuentaId]) {
    cuentaId = catalogo.nombreAId[cuentaId];
  }
  if (!catalogo.porId[cuentaId]) {
    return { status: "ERROR", mensaje: "Cuenta no encontrada en el catálogo: " + cuentaId };
  }
  var nombreCuenta = catalogo.porId[cuentaId].nombre;

  var saldoInicial = 0;
  var dataSH = sheetSaldosHist.getDataRange().getValues();
  for (var s = 1; s < dataSH.length; s++) {
    if ((dataSH[s][0] || "").toString().trim().toUpperCase() === cuentaId) {
      saldoInicial = limpiarNumero(dataSH[s][3]);
      break;
    }
  }

  var lastRow = sheetHist.getLastRow();
  var lastCol = sheetHist.getLastColumn();
  var headers = sheetHist.getRange(1, 1, 1, lastCol).getValues()[0];

  var idx = {};
  for (var h = 0; h < headers.length; h++) {
    var hh = (headers[h] || "").toString().trim().toUpperCase();
    if (hh === "FECHA_HORA") idx["FECHA"] = h;
    if (hh === "ORIGEN") idx["ORIGEN_TXT"] = h;
    if (hh === "DESTINO") idx["DESTINO_TXT"] = h;
    if (hh === "TIPO_OPERACION_ID") idx["TIPO_OP"] = h;
    if (hh === "CUENTA_ID_ORIGEN") idx["CTA_O"] = h;
    if (hh === "CUENTA_ID_DESTINO") idx["CTA_D"] = h;
    if (hh === "MONTO") idx["MONTO"] = h;
    if (hh === "COMISION_BS") idx["COMISION"] = h;
    if (hh === "CONCEPTO") idx["CONCEPTO"] = h;
    if (hh === "TIPO") idx["TIPO_LEGACY"] = h;
  }

  var dataHist = lastRow >= 2 ? sheetHist.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];
  var movimientos = [];
  var saldoCorriente = saldoInicial;
  var totalIngresos = 0;
  var totalEgresos = 0;

  dataHist.sort(function(a, b) {
    var fa = a[idx["FECHA"]] instanceof Date ? a[idx["FECHA"]].getTime() : new Date(a[idx["FECHA"]]).getTime();
    var fb = b[idx["FECHA"]] instanceof Date ? b[idx["FECHA"]].getTime() : new Date(b[idx["FECHA"]]).getTime();
    return fa - fb;
  });

  for (var r = 0; r < dataHist.length; r++) {
    var fila = dataHist[r];
    var idTx = (fila[0] || "").toString().trim();
    if (idTx.indexOf("TX-") !== 0) continue;

    var fechaStr = _normalizarFecha(fila[idx["FECHA"]], "America/Caracas");
    if (!fechaStr || fechaStr < fechaDesde || fechaStr > fechaHasta) continue;

    var ctaO = _resolverIdCuentaFila(idx["CTA_O"] !== undefined ? fila[idx["CTA_O"]] : "", fila[idx["ORIGEN_TXT"]], catalogo);
    var ctaD = _resolverIdCuentaFila(idx["CTA_D"] !== undefined ? fila[idx["CTA_D"]] : "", fila[idx["DESTINO_TXT"]], catalogo);

    var esOrigen = (ctaO === cuentaId);
    var esDestino = (ctaD === cuentaId);
    if (!esOrigen && !esDestino) continue;

    var tipoOp = idx["TIPO_OP"] !== undefined ? (fila[idx["TIPO_OP"]] || "").toString().trim().toUpperCase() : "";
    var tipoLegacy = (fila[idx["TIPO_LEGACY"]] || "").toString().trim().toUpperCase();
    var monto = limpiarNumero(fila[idx["MONTO"]]);
    var comision = limpiarNumero(fila[idx["COMISION"]] || 0);
    var concepto = (fila[idx["CONCEPTO"]] || "").toString().trim();

    if (monto <= 0 && comision <= 0) continue;

    var efectivo = 0;
    var signo = "";

    if (esOrigen && tipoLegacy.indexOf("CIERRE") === -1) {
      var esNomina = (tipoLegacy.indexOf("PAGO_NOMINA") === 0 || tipoLegacy.indexOf("LIQUIDACION") === 0);
      var debito = esNomina ? monto : (monto + comision);
      efectivo = -debito;
      saldoCorriente -= debito;
      totalEgresos += debito;
      signo = "-";
    } else if (esDestino) {
      efectivo = monto;
      saldoCorriente += monto;
      totalIngresos += monto;
      signo = "+";
    } else {
      continue;
    }

    movimientos.push({
      idTx: idTx,
      fecha: fechaStr,
      tipo: tipoLegacy || tipoOp,
      concepto: concepto,
      monto: monto,
      comision: comision,
      efectivo: _r2(efectivo),
      signo: signo,
      saldoCorriente: _r2(saldoCorriente)
    });
  }

  return {
    status: "SUCCESS",
    cuentaId: cuentaId,
    nombreCuenta: nombreCuenta,
    fechaDesde: fechaDesde,
    fechaHasta: fechaHasta,
    saldoInicial: _r2(saldoInicial),
    totalIngresos: _r2(totalIngresos),
    totalEgresos: _r2(totalEgresos),
    saldoFinal: _r2(saldoCorriente),
    movimientos: movimientos
  };
}

// ============================================================================
// PASO 8: ESTADO FINANCIERO EJECUTIVO
// ============================================================================

function obtenerEstadoFinanciero(payload) {
  if (!payload) payload = {};

  var fechaDesde = (payload.fechaDesde || "").toString().trim();
  var fechaHasta = (payload.fechaHasta || "").toString().trim();
  if (!fechaDesde || !fechaHasta) return { status: "ERROR", mensaje: "Faltan fechas" };

  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  var sheetSaldosHist = ss.getSheetByName("SALDOS_HISTORICOS");
  var catalogo = _cargarCatalogoCuentas(ss);

  if (!sheetHist || !sheetSaldosHist || Object.keys(catalogo.porId).length === 0) {
    return { status: "ERROR", mensaje: "Faltan hojas necesarias" };
  }

  var tasaInicial = obtenerTasa(fechaDesde, "BCV");
  var tasaFinal = obtenerTasa(fechaHasta, "BCV");
  if (tasaInicial <= 0) tasaInicial = 1;
  if (tasaFinal <= 0) tasaFinal = 1;

  var cuentasMap = {};
  for (var idCat in catalogo.porId) {
    cuentasMap[idCat] = {
      id: idCat,
      nombre: catalogo.porId[idCat].nombre,
      saldoInicialBs: 0,
      ingresosBs: 0,
      egresosBs: 0,
      comisionesBs: 0
    };
  }

  var dataSH = sheetSaldosHist.getDataRange().getValues();
  for (var s = 1; s < dataSH.length; s++) {
    var idSH = (dataSH[s][0] || "").toString().trim().toUpperCase();
    if (cuentasMap[idSH]) {
      cuentasMap[idSH].saldoInicialBs = limpiarNumero(dataSH[s][3]);
    }
  }

  var lastRow = sheetHist.getLastRow();
  var lastCol = sheetHist.getLastColumn();
  var headers = sheetHist.getRange(1, 1, 1, lastCol).getValues()[0];

  var idx = {};
  for (var h = 0; h < headers.length; h++) {
    var hh = (headers[h] || "").toString().trim().toUpperCase();
    if (hh === "FECHA_HORA") idx["FECHA"] = h;
    if (hh === "ORIGEN") idx["ORIGEN_TXT"] = h;
    if (hh === "DESTINO") idx["DESTINO_TXT"] = h;
    if (hh === "CUENTA_ID_ORIGEN") idx["CTA_O"] = h;
    if (hh === "CUENTA_ID_DESTINO") idx["CTA_D"] = h;
    if (hh === "MONTO") idx["MONTO"] = h;
    if (hh === "COMISION_BS") idx["COMISION"] = h;
    if (hh === "TIPO") idx["TIPO_LEGACY"] = h;
  }

  var dataHist = lastRow >= 2 ? sheetHist.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];

  var totalIngresosGlobalBs = 0;
  var totalEgresosGlobalBs = 0;
  var totalComisionesGlobalBs = 0;

  for (var r = 0; r < dataHist.length; r++) {
    var fila = dataHist[r];
    var idTx = (fila[0] || "").toString().trim();
    if (idTx.indexOf("TX-") !== 0) continue;

    var fechaStr = _normalizarFecha(fila[idx["FECHA"]], "America/Caracas");
    if (!fechaStr || fechaStr < fechaDesde || fechaStr > fechaHasta) continue;

    var ctaO = _resolverIdCuentaFila(idx["CTA_O"] !== undefined ? fila[idx["CTA_O"]] : "", fila[idx["ORIGEN_TXT"]], catalogo);
    var ctaD = _resolverIdCuentaFila(idx["CTA_D"] !== undefined ? fila[idx["CTA_D"]] : "", fila[idx["DESTINO_TXT"]], catalogo);
    var monto = limpiarNumero(fila[idx["MONTO"]]);
    var comision = limpiarNumero(fila[idx["COMISION"]] || 0);
    var tipoLegacy = (fila[idx["TIPO_LEGACY"]] || "").toString().toUpperCase();
    var esTraspaso = tipoLegacy.indexOf("TRASPASO") === 0;

    if (ctaO && cuentasMap[ctaO] && monto > 0 && tipoLegacy.indexOf("CIERRE") === -1) {
      var esNomina = (tipoLegacy.indexOf("PAGO_NOMINA") === 0 || tipoLegacy.indexOf("LIQUIDACION") === 0);
      var salidaCuenta = esNomina ? monto : (monto + comision);
      cuentasMap[ctaO].egresosBs += salidaCuenta;
      cuentasMap[ctaO].comisionesBs += comision;
      if (!esTraspaso) {
        totalEgresosGlobalBs += salidaCuenta;
      }
      totalComisionesGlobalBs += comision;
    }

    if (ctaD && cuentasMap[ctaD] && monto > 0) {
      cuentasMap[ctaD].ingresosBs += monto;
      if (!esTraspaso) {
        totalIngresosGlobalBs += monto;
      }
    }
  }

  var resumenCuentas = [];
  var devaluacionGlobalUsd = 0;

  for (var idCta in cuentasMap) {
    var cta = cuentasMap[idCta];
    if (cta.ingresosBs === 0 && cta.egresosBs === 0 && cta.saldoInicialBs === 0) continue;

    var saldoFinalBs = cta.saldoInicialBs + cta.ingresosBs - cta.egresosBs;
    var saldoInicialUsd = cta.saldoInicialBs / tasaInicial;
    var flujoNetoBs = cta.ingresosBs - cta.egresosBs;
    var flujoNetoUsd = flujoNetoBs / tasaFinal;
    var saldoEsperadoUsd = saldoInicialUsd + flujoNetoUsd;
    var saldoFinalUsd = saldoFinalBs / tasaFinal;
    var devaluacionUsd = saldoFinalUsd - saldoEsperadoUsd;

    if (Math.abs(devaluacionUsd) < 0.01) devaluacionUsd = 0;
    devaluacionGlobalUsd += devaluacionUsd;

    resumenCuentas.push({
      id: cta.id,
      nombre: cta.nombre,
      saldoInicialBs: _r2(cta.saldoInicialBs),
      saldoInicialUsd: _r2(saldoInicialUsd),
      ingresosBs: _r2(cta.ingresosBs),
      egresosBs: _r2(cta.egresosBs),
      saldoFinalBs: _r2(saldoFinalBs),
      saldoFinalUsd: _r2(saldoFinalUsd),
      devaluacionUsd: _r2(devaluacionUsd)
    });
  }

  return {
    status: "SUCCESS",
    periodo: { desde: fechaDesde, hasta: fechaHasta },
    tasas: { inicial: tasaInicial, final: tasaFinal },
    resumenGlobal: {
      ingresosBs: _r2(totalIngresosGlobalBs),
      egresosBs: _r2(totalEgresosGlobalBs),
      comisionesBs: _r2(totalComisionesGlobalBs),
      devaluacionUsd: _r2(devaluacionGlobalUsd)
    },
    cuentas: resumenCuentas
  };
}

// ============================================================================
// PASO 9: RESUMEN DEL CIERRE DIARIO (ÚNICA VERSIÓN)
// ============================================================================

function obtenerResumenCierreDiario(payload) {
  if (!payload) payload = {};

  var fechaBusqueda = (payload.fecha || "").toString().trim();
  if (!fechaBusqueda) {
    fechaBusqueda = Utilities.formatDate(new Date(), "America/Caracas", "yyyy-MM-dd");
  }

  var ss = obtenerSpreadsheet();
  var sheetHist = ss.getSheetByName("HISTORIAL");
  var catalogo = _cargarCatalogoCuentas(ss);

  if (!sheetHist || Object.keys(catalogo.porId).length === 0) {
    return { status: "ERROR", mensaje: "Faltan hojas necesarias" };
  }

  var cuentasMap = {};
  for (var idCat in catalogo.porId) {
    cuentasMap[idCat] = {
      id: idCat,
      nombre: catalogo.porId[idCat].nombre,
      ingresos: 0,
      egresos: 0,
      movimientos: []
    };
  }

  var lastRow = sheetHist.getLastRow();
  var lastCol = sheetHist.getLastColumn();
  var headers = sheetHist.getRange(1, 1, 1, lastCol).getValues()[0];

  var idx = {};
  for (var h = 0; h < headers.length; h++) {
    var hh = (headers[h] || "").toString().trim().toUpperCase();
    if (hh === "FECHA_HORA") idx["FECHA"] = h;
    if (hh === "ORIGEN") idx["ORIGEN_TXT"] = h;
    if (hh === "DESTINO") idx["DESTINO_TXT"] = h;
    if (hh === "CUENTA_ID_ORIGEN") idx["CTA_O"] = h;
    if (hh === "CUENTA_ID_DESTINO") idx["CTA_D"] = h;
    if (hh === "MONTO") idx["MONTO"] = h;
    if (hh === "COMISION_BS") idx["COMISION"] = h;
    if (hh === "CONCEPTO") idx["CONCEPTO"] = h;
    if (hh === "TIPO") idx["TIPO_LEGACY"] = h;
    if (hh === "TASA_USD") idx["TASA_USD"] = h;
    if (hh === "CATEGORIA") idx["CATEGORIA"] = h;
  }

  var tasaDia = obtenerTasa(fechaBusqueda, "BCV");
  if (tasaDia <= 0) tasaDia = 1;

  var dataHist = lastRow >= 2 ? sheetHist.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];
  var totalVentasDia = 0;
  var totalEgresosDia = 0;

  for (var r = 0; r < dataHist.length; r++) {
    var fila = dataHist[r];
    var idTx = (fila[0] || "").toString().trim();
    if (idTx.indexOf("TX-") !== 0) continue;

    var fechaStr = _normalizarFecha(fila[idx["FECHA"]], "America/Caracas");
    if (fechaStr !== fechaBusqueda) continue;

    var ctaO = _resolverIdCuentaFila(idx["CTA_O"] !== undefined ? fila[idx["CTA_O"]] : "", fila[idx["ORIGEN_TXT"]], catalogo);
    var ctaD = _resolverIdCuentaFila(idx["CTA_D"] !== undefined ? fila[idx["CTA_D"]] : "", fila[idx["DESTINO_TXT"]], catalogo);
    var monto = limpiarNumero(fila[idx["MONTO"]]);
    var comision = limpiarNumero(fila[idx["COMISION"]] || 0);
    var concepto = (fila[idx["CONCEPTO"]] || "").toString();
    var tipoLegacy = (fila[idx["TIPO_LEGACY"]] || "").toString().toUpperCase();
    var categoriaFila = idx["CATEGORIA"] !== undefined ? (fila[idx["CATEGORIA"]] || "").toString().toUpperCase() : "";
    var tasaFila = limpiarNumero(fila[idx["TASA_USD"]] || 0);
    var tasaRef = tasaFila > 0 ? tasaFila : tasaDia;

    var esTraspaso = tipoLegacy.indexOf("TRASPASO") === 0 || tipoLegacy.indexOf("COMPRA_DIVISA") === 0;
    var esIngreso = !esTraspaso && (
      tipoLegacy.indexOf("CIERRE") !== -1 ||
      tipoLegacy.indexOf("INGRESO") !== -1 ||
      categoriaFila.indexOf("VENTA") !== -1
    );
    var esEgreso = !esTraspaso && (
      tipoLegacy.indexOf("EGRESO") !== -1 ||
      tipoLegacy.indexOf("GASTO") !== -1 ||
      tipoLegacy.indexOf("NOMINA") !== -1 ||
      tipoLegacy.indexOf("LIQUIDACION") !== -1 ||
      tipoLegacy.indexOf("CARGO") !== -1 ||
      tipoLegacy.indexOf("PRESTAMO") !== -1
    );

    if (ctaD && cuentasMap[ctaD] && esIngreso && monto > 0) {
      cuentasMap[ctaD].ingresos += monto;
      totalVentasDia += monto;
      cuentasMap[ctaD].movimientos.push({
        idTx: idTx,
        tipo: "Ingreso",
        concepto: concepto,
        montoBs: _r2(monto),
        montoUsd: _r2(monto / tasaRef)
      });
    }

    if (ctaO && cuentasMap[ctaO] && esEgreso && monto > 0) {
      var esNomina = (tipoLegacy.indexOf("PAGO_NOMINA") === 0 || tipoLegacy.indexOf("LIQUIDACION") === 0);
      var salida = esNomina ? monto : (monto + comision);
      cuentasMap[ctaO].egresos += salida;
      totalEgresosDia += salida;
      cuentasMap[ctaO].movimientos.push({
        idTx: idTx,
        tipo: "Egreso",
        concepto: concepto,
        montoBs: _r2(salida),
        montoUsd: _r2(salida / tasaRef)
      });
    }
  }

  var resumenCuentas = [];
  for (var idCta in cuentasMap) {
    var cta = cuentasMap[idCta];
    if (cta.ingresos === 0 && cta.egresos === 0) continue;
    cta.ingresos = _r2(cta.ingresos);
    cta.egresos = _r2(cta.egresos);
    cta.saldoFinal = _r2(cta.ingresos - cta.egresos);
    resumenCuentas.push(cta);
  }

  return {
    status: "SUCCESS",
    fecha: fechaBusqueda,
    tasaBCV: tasaDia,
    totalVentasDia: _r2(totalVentasDia),
    totalEgresosDia: _r2(totalEgresosDia),
    cuentas: resumenCuentas
  };
}

/**
 * Respalda la pestaña HISTORIAL y normaliza exclusivamente los 22 movimientos
 * específicos de CTA-08 (USDT) de noviembre 2026 identificados por su ID TX-.
 * No modifica ninguna otra fila ni columna ajena a estos IDs.
 */
function normalizarTransaccionesUsdtNoviembre() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetHist = ss.getSheetByName("HISTORIAL");
  if (!sheetHist) {
    throw new Error("No se encontró la pestaña 'HISTORIAL'.");
  }

  // 1. Crear respaldo completo antes de modificar
  const tz = Session.getScriptTimeZone();
  const marcaTiempo = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd_HHmmss");
  const nombreBackup = "HISTORIAL_BACKUP_" + marcaTiempo;
  sheetHist.copyTo(ss).setName(nombreBackup);

  // 2. Lista blanca exacta de los 22 IDs TX- de CTA-08 (noviembre 2026) a normalizar
  const AJUSTES_USDT = {
    "TX-572337030": { usdt: 5195.25, bs: 5129738.89 }, // 01/11 Compra USDT a tasa 987,39
    "TX-485121655": { usdt: 1114.76, bs: 1180620.02 }, // 10/11 Compra USDT a tasa 1059,08
    "TX-159772146": { usdt: 3000.00, bs: 2697811.50 }, // 10/11 Traspaso Efectivo USD -> USDT
    "TX-374308729": { usdt: 533.93,  bs: 570295.97  }, // 10/11 Compra USDT a tasa 1068,11
    "TX-994711104": { usdt: 10.00,   bs: 10504.50   }, // 10/11 Tobos / Yetzon (÷ 1050,45)
    "TX-806599128": { usdt: 3.50,    bs: 3676.58    }, // 10/11 Cashback / Binance (÷ 1050,45)
    "TX-522418537": { usdt: 27.47,   bs: 28855.86   }, // 10/11 Binance (÷ 1050,45)
    "TX-986235923": { usdt: 8703.47, bs: 9396701.39 }, // 11/11 Pago X8 / Notas #04087-88-89 (÷ 1079,65)
    "TX-408290992": { usdt: 176.00,  bs: 189034.56  }, // 14/11 Jerry / Farmatodo (÷ 1074,06)
    "TX-691788517": { usdt: 140.00,  bs: 150368.40  }, // 14/11 Jerry / Tobos (÷ 1074,06)
    "TX-590323248": { usdt: 150.00,  bs: 161799.00  }, // 19/11 Jerry (÷ 1078,66)
    "TX-965862232": { usdt: 9.26,    bs: 9988.39    }, // 19/11 Tobo (÷ 1078,66)
    "TX-227855124": { usdt: 2506.08, bs: 2743054.92 }, // 22/11 Compra USDT a tasa 1094,56
    "TX-556959825": { usdt: 2215.31, bs: 2401706.18 }, // 22/11 Compra USDT a tasa 1094,02
    "TX-591115266": { usdt: 3186.96, bs: 3489083.81 }, // 22/11 Compra USDT a tasa 1094,80
    "TX-343669806": { usdt: 1129.17, bs: 1250081.52 }, // 23/11 Compra USDT a tasa 1107,08
    "TX-644161103": { usdt: 8.82,    bs: 9562.11    }, // 23/11 Binance (÷ 1084,14)
    "TX-260929595": { usdt: 602.60,  bs: 662890.13  }, // 24/11 Compra USDT a tasa 1100,05
    "TX-718197435": { usdt: 3731.63, bs: 4140392.75 }, // 25/11 Compra USDT a tasa 1109,54
    "TX-763788319": { usdt: 50.00,   bs: 55006.50   }, // 25/11 Jerry (÷ 1100,13)
    "TX-720705333": { usdt: 20.00,   bs: 27500.00   }, // 26/11 Compra USDT a tasa 1375,00
    "TX-551314949": { usdt: 50.00,   bs: 54356.00   }  // 30/11 Jerry - Cena (÷ 1087,12)
  };

  const lastRow = sheetHist.getLastRow();
  const lastCol = Math.max(sheetHist.getLastColumn(), 23);
  if (lastRow < 2) {
    throw new Error("La pestaña HISTORIAL no tiene filas de datos.");
  }

  const range = sheetHist.getRange(2, 1, lastRow - 1, lastCol);
  const values = range.getValues();

  let actualizadas = 0;
  let yaNormalizadas = 0;
  const encontrados = new Set();

  for (let i = 0; i < values.length; i++) {
    const row = values[i];
    const txId = String(row[0] || "").trim(); // Columna A: ID_TX

    if (!Object.prototype.hasOwnProperty.call(AJUSTES_USDT, txId)) {
      continue; // No tocar ninguna otra fila
    }

    encontrados.add(txId);
    const objetivo = AJUSTES_USDT[txId];
    const montoActual = Number(row[5]) || 0;
    const monedaActual = String(row[6] || "").trim().toUpperCase();

    // Evitar reprocesar si ya fue normalizada previamente
    if (monedaActual === "USDT" && Math.abs(montoActual - objetivo.usdt) < 0.001) {
      yaNormalizadas++;
      continue;
    }

    // Columna F (índice 5): MONTO en USDT nativo
    row[5] = objetivo.usdt;
    // Columna G (índice 6): MONEDA = "USDT"
    row[6] = "USDT";
    // Columna H (índice 7): MONTO_NETO_BS conserva su contrapartida exacta en Bolívares
    row[7] = objetivo.bs;

    // Si TX-551314949 tiene vacíos los IDs de cuenta al final (Cols U, V, W), completarlos
    if (txId === "TX-551314949" && !String(row[21] || "").trim()) {
      row[20] = "REVISAR"; // Col U: ID_CUENTA_ORIGEN
      row[21] = "CTA-08";  // Col V: ID_CUENTA_DESTINO
      row[22] = "T-03";    // Col W: TIPO_ID
    }

    values[i] = row;
    actualizadas++;
    console.log(
      "Actualizada " + txId +
      " | Antes: " + montoActual + " " + monedaActual +
      " -> Ahora: " + objetivo.usdt + " USDT (Bs ref: " + objetivo.bs + ")"
    );
  }

  if (actualizadas > 0) {
    range.setValues(values);
  }

  // Verificar si faltó algún ID de la lista
  const faltantes = Object.keys(AJUSTES_USDT).filter(id => !encontrados.has(id));
  const resumen =
    "Respaldo creado: " + nombreBackup +
    " | Filas actualizadas: " + actualizadas +
    " | Ya estaban en USDT: " + yaNormalizadas +
    (faltantes.length > 0 ? " | IDs no encontrados: " + faltantes.join(", ") : "");

  console.log(resumen);
  ss.toast(resumen, "CONTROL Y GESTION", 10);
}
// ============================================================================
// CONSULTA DIARIA DETALLADA POR CUENTA (SALDO INICIAL, VENTAS, SALIDAS, FINAL)
// ============================================================================

function obtenerResumenDiarioPorCuenta(payload) {
  if (!payload) payload = {};
  var tz = "America/Caracas";
  var fechaBuscada = (payload.fecha || "").toString().trim().substring(0, 10);
  if (!fechaBuscada) {
    fechaBuscada = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
  }

  var ss = obtenerSpreadsheet();
  var sheetSaldos = ss.getSheetByName("SALDOS");
  var sheetHist = ss.getSheetByName("HISTORIAL");
  if (!sheetSaldos || !sheetHist) {
    return { status: "ERROR", mensaje: "Faltan pestañas SALDOS o HISTORIAL" };
  }

  // 1. Tasas vigentes de la fecha consultada (BCV y USDT)
  var tasaBCV = _r2(obtenerTasa(fechaBuscada, "BCV"));
  var tasaUSDT = _r2(obtenerTasa(fechaBuscada, "USDT"));

  // 2. Leer saldos actuales desde la hoja SALDOS
  var cuentasMap = {};
  var ordenCuentas = [];
  var lastS = sheetSaldos.getLastRow();
  if (lastS >= 2) {
    var dataS = sheetSaldos.getRange(2, 1, lastS - 1, 2).getValues();
    for (var s = 0; s < dataS.length; s++) {
      var nombreCta = dataS[s][0] ? dataS[s][0].toString().trim() : "";
      if (!nombreCta) continue;
      var saldoHoy = _r2(limpiarNumero(dataS[s][1]));
      ordenCuentas.push(nombreCta);
      cuentasMap[nombreCta] = {
        cuenta: nombreCta,
        moneda: monedaDeCuenta(nombreCta),
        saldoActualHoy: saldoHoy,
        netoDesdeFecha: 0,
        saldoInicial: 0,
        ventasDia: 0,
        otrasEntradas: 0,
        salidas: 0,
        saldoFinal: 0,
        lotes: []
      };
    }
  }

  function buscarCtaEnMapa(nombre) {
    var clean = (nombre || "").toString().trim();
    if (!clean) return null;
    var keyBuscada = clean.toUpperCase().replace(/[_ ]/g, "");
    for (var k in cuentasMap) {
      if (k.toUpperCase().replace(/[_ ]/g, "") === keyBuscada) {
        return cuentasMap[k];
      }
    }
    return null;
  }

  // 3. Recorrer HISTORIAL desde fechaBuscada hasta hoy
  var totalVentasBs = 0;
  var totalEntradasBs = 0;
  var totalSalidasBs = 0;

  var lastH = sheetHist.getLastRow();
  if (lastH >= 2) {
    var dataH = sheetHist.getRange(2, 1, lastH - 1, 16).getValues();
    for (var i = 0; i < dataH.length; i++) {
      var row = dataH[i];
      var idTx = row[0] ? row[0].toString().trim().toUpperCase() : "";
      if (idTx.indexOf("TX-") !== 0 || idTx.indexOf("TX-AUDIT-") === 0) continue;

      var fRow = _normalizarFecha(row[1], tz);
      if (!fRow || fRow < fechaBuscada) continue;

      var tipo = row[2] ? row[2].toString().toUpperCase().trim() : "";
      if (tipo === "OBSERVACION") continue;

      var origen = row[3] ? row[3].toString().trim() : "";
      var destino = row[4] ? row[4].toString().trim() : "";
      var monto = _r2(limpiarNumero(row[5]));
      var monedaRow = row[6] ? row[6].toString().toUpperCase().trim() : "BS";
      var montoNeto = _r2(limpiarNumero(row[7]));
      var comision = _r2(limpiarNumero(row[8]));
      var concepto = row[9] ? row[9].toString().trim() : "";
      var tasaRowUsd = _r2(limpiarNumero(row[10]));
      var tasaRowUsdt = _r2(limpiarNumero(row[11]));
      var categoria = row[12] ? row[12].toString().toUpperCase().trim() : "";

      var esDelDia = (fRow === fechaBuscada);
      var tasaRefUsd = tasaRowUsd > 0 ? tasaRowUsd : tasaBCV;
      var tasaRefUsdt = tasaRowUsdt > 0 ? tasaRowUsdt : tasaUSDT;

      // Caso A: Ventas / Cierres
      if (tipo.indexOf("CIERRE") === 0 || (tipo.indexOf("INGRESO") === 0 && (categoria === "VENTA" || categoria === "VENTAS"))) {
        var ctaVenta = buscarCtaEnMapa(destino);
        if (ctaVenta && monto > 0) {
          ctaVenta.netoDesdeFecha = _r2(ctaVenta.netoDesdeFecha + monto);
          if (esDelDia) {
            ctaVenta.ventasDia = _r2(ctaVenta.ventasDia + monto);
            ctaVenta.lotes.push({
              detalle: concepto || tipo,
              monto: monto
            });
          }
        }
        if (esDelDia && monto > 0) {
          var eqBsV = (monedaRow === "USD") ? _r2(monto * tasaRefUsd) :
                      (monedaRow === "USDT") ? _r2(monto * tasaRefUsdt) : monto;
          totalVentasBs = _r2(totalVentasBs + eqBsV);
        }
      }
      // Caso B: Compra de divisa
      else if (tipo.indexOf("COMPRA_DIVISA") === 0) {
        var ctaOrigCD = buscarCtaEnMapa(origen);
        var ctaDestCD = buscarCtaEnMapa(destino);
        var matchDiv = concepto.match(/Compra\s+([\d.,]+)/i) || concepto.match(/([\d.,]+)\s+[A-Z]+\s+a\s+tasa/i);
        var montoDiv = matchDiv ? _r2(limpiarNumero(matchDiv[1])) : (tasaRefUsd > 0 ? _r2(monto / tasaRefUsd) : 0);

        if (ctaOrigCD && monto > 0) {
          ctaOrigCD.netoDesdeFecha = _r2(ctaOrigCD.netoDesdeFecha - monto);
          if (esDelDia) ctaOrigCD.salidas = _r2(ctaOrigCD.salidas + monto);
        }
        if (ctaDestCD && montoDiv > 0) {
          ctaDestCD.netoDesdeFecha = _r2(ctaDestCD.netoDesdeFecha + montoDiv);
          if (esDelDia) ctaDestCD.otrasEntradas = _r2(ctaDestCD.otrasEntradas + montoDiv);
        }
      }
      // Caso C: Traspasos entre cuentas
      else if (tipo.indexOf("TRASPASO") === 0) {
        var ctaOrigT = buscarCtaEnMapa(origen);
        var ctaDestT = buscarCtaEnMapa(destino);
        var matchE = concepto.match(/Enviado:\s*([\d.,]+)/i);
        var matchR = concepto.match(/Recibido:\s*([\d.,]+)/i);
        var matchC = concepto.match(/Com:\s*([\d.,]+)/i);

        var enviado = matchE ? _r2(limpiarNumero(matchE[1])) : monto;
        var recibido = matchR ? _r2(limpiarNumero(matchR[1])) : (montoNeto > 0 ? montoNeto : monto);
        var comT = matchC ? _r2(limpiarNumero(matchC[1])) : comision;
        var salidaT = _r2(enviado + comT);

        if (ctaOrigT && salidaT > 0) {
          ctaOrigT.netoDesdeFecha = _r2(ctaOrigT.netoDesdeFecha - salidaT);
          if (esDelDia) ctaOrigT.salidas = _r2(ctaOrigT.salidas + salidaT);
        }
        if (ctaDestT && recibido > 0) {
          ctaDestT.netoDesdeFecha = _r2(ctaDestT.netoDesdeFecha + recibido);
          if (esDelDia) ctaDestT.otrasEntradas = _r2(ctaDestT.otrasEntradas + recibido);
        }
      }
      // Caso D: Otros ingresos (no ventas)
      else if (tipo.indexOf("INGRESO") === 0 || tipo.indexOf("SOBRANTE") === 0) {
        var ctaDestI = buscarCtaEnMapa(destino);
        if (ctaDestI && monto > 0) {
          ctaDestI.netoDesdeFecha = _r2(ctaDestI.netoDesdeFecha + monto);
          if (esDelDia) ctaDestI.otrasEntradas = _r2(ctaDestI.otrasEntradas + monto);
        }
        if (esDelDia && monto > 0) {
          var eqBsI = (monedaRow === "USD") ? _r2(monto * tasaRefUsd) :
                      (monedaRow === "USDT") ? _r2(monto * tasaRefUsdt) : monto;
          totalEntradasBs = _r2(totalEntradasBs + eqBsI);
        }
      }
      // Caso E: Egresos, nómina, gastos, cargos, préstamos, faltantes
      else if (
        tipo.indexOf("GASTO") === 0 || tipo.indexOf("EGRESO") === 0 ||
        tipo.indexOf("CARGO") === 0 || tipo.indexOf("FALTANTE") === 0 ||
        tipo.indexOf("PAGO_NOMINA") === 0 || tipo.indexOf("LIQUIDACION") === 0 ||
        tipo.indexOf("PRESTAMO") === 0
      ) {
        var ctaOrigE = buscarCtaEnMapa(origen);
        if (ctaOrigE && monto > 0) {
          var comApl = comision;
          if (ctaOrigE.moneda === "USD" && tasaRefUsd > 0) comApl = _r2(comision / tasaRefUsd);
          else if (ctaOrigE.moneda === "USDT" && tasaRefUsdt > 0) comApl = _r2(comision / tasaRefUsdt);
          var salidaE = _r2(monto + comApl);

          ctaOrigE.netoDesdeFecha = _r2(ctaOrigE.netoDesdeFecha - salidaE);
          if (esDelDia) ctaOrigE.salidas = _r2(ctaOrigE.salidas + salidaE);
        }
        if (esDelDia && monto > 0) {
          var eqBsE = (monedaRow === "USD") ? _r2(monto * tasaRefUsd) :
                      (monedaRow === "USDT") ? _r2(monto * tasaRefUsdt) : monto;
          totalSalidasBs = _r2(totalSalidasBs + eqBsE + comision);
        }
      }
    }
  }

  // 4. Armar resultado final por cuenta
  var resumenCuentas = [];
  for (var c = 0; c < ordenCuentas.length; c++) {
    var item = cuentasMap[ordenCuentas[c]];
    item.saldoInicial = _r2(item.saldoActualHoy - item.netoDesdeFecha);
    item.saldoFinal = _r2(item.saldoInicial + item.ventasDia + item.otrasEntradas - item.salidas);

    resumenCuentas.push({
      cuenta: item.cuenta,
      moneda: item.moneda,
      saldoInicial: item.saldoInicial,
      ventasDia: item.ventasDia,
      otrasEntradas: item.otrasEntradas,
      salidas: item.salidas,
      saldoFinal: item.saldoFinal,
      lotes: item.lotes
    });
  }

  var totalVentasUsd = (tasaBCV > 0) ? _r2(totalVentasBs / tasaBCV) : 0;

  return {
    status: "SUCCESS",
    fecha: fechaBuscada,
    tasaBCV: tasaBCV,
    tasaUSDT: tasaUSDT,
    totalVentasBs: totalVentasBs,
    totalVentasUsd: totalVentasUsd,
    totalEntradasBs: totalEntradasBs,
    totalSalidasBs: totalSalidasBs,
    cuentas: resumenCuentas
  };
}