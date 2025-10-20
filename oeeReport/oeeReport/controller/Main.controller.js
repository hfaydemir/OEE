sap.ui.define(
    [
      "sap/ui/core/Fragment",
      "COMMON/abstract/ReportController",
      "sap/ui/model/json/JSONModel",
      "sap/m/MessageToast",
      "sap/m/MessageBox",
      "sap/m/ButtonType",
      "oeeReport/model/formatter",
      "COMMON/transactionFetcher",
      "COMMON/userInfoHelper",
    ],
    function (
      Fragment,
      Controller,
      JSONModel,
      MessageToast,
      MessageBox,
      ButtonType,
      Formatter,
      TransactionFetcher,
      UserInfoHelper
    ) {
      "use strict";
      let filterController;
      let tableModels = {};
      return Controller.extend("oeeReport.controller.Main", {
        formatter: Formatter,
        onInit: async function () {
          await Controller.prototype.onInit.apply(this, arguments);
          filterController = this.getView().byId("idFilterView").getController();
          this.tableType = "sku";
          // Footer butonunun başlangıç görünürlüğünü ayarla (view yüklendiyse)
          const oBtn = this.byId("idGetDurusDetayButton");
          if (oBtn) {
            // Sadece "shift" seçiliyse görünür olsun
            oBtn.setVisible(this.tableType === "shift");
          }
          if (!this.errorFragment) {
            this.errorFragment = sap.ui.xmlfragment(
              "Z_ERROR_FRAGMENT",
              "oeeReport.view.fragments.errorFragment",
              this
            );
            this.getView().addDependent(this.errorFragment);
          }
          const bus = sap.ui.getCore().getEventBus();
          bus.subscribe("open", "onMasterDataDetail", this.masterDataEdit, this);
          this.setCurrentType();
        },
        setCurrentType: function () {
          /** @type string */
          const urlType = UserInfoHelper.getURIData().TYPE;
  
          if (urlType == "Periodic") {
            this.onPressPeriodic();
            filterController.onPressSearch(
              this.getView().byId("idPeriodicButton").getType()
            );
          }
        },
  
        // Section: Table
  
        getTableData: function (getNewData = true) {
            const type = this.getView().byId("idPeriodicButton").getType();
            if (!this.mainFilterParams) return;

            // --- YENİ EKLENEN SATIR ---
            // İstek gönderilirken butonları kilitle
            this.byId("idTypeSegmentButton").setEnabled(false);
  
          let trxPath;
          if (type == "Default") {
            trxPath = "MES/REPORTS/skuBasedOEEReport/T_GET_SKU_BASED_OEE_REPORT";
          } else if (type == "Emphasized") {
            trxPath = "MES/REPORTS/skuBasedOEEReport/T_GET_PERIODIC_BASED_REPORT";
          }
  
          this.mainFilterParams.I_TYPE = this.tableType;
  
          this.byId("idTableReport").setBusy(true);
          if (
            tableModels[this.mainFilterParams.I_TYPE] == undefined ||
            getNewData
          ) {
            TransactionFetcher.async(
              trxPath,
              this.mainFilterParams,
              "O_JSON",
              this.getTableDataCB,
              this,
              "GET"
            );
          } else {
            this.getTableDataCB(tableModels[this.mainFilterParams.I_TYPE]);
          }
        },
  
        getTableDataCB: function (data) {
             // --- YENİ EKLENEN SATIR ---
                // Yanıt geldiğinde butonları tekrar aktif et
                this.byId("idTypeSegmentButton").setEnabled(true);

                this.byId("idTableReport").setBusy(false);

                if (data[1] === "E") {
            this.errorFragment.open();
            this.getErrorData(true, this.mainFilterParams);
            MessageBox.error(data[0]);
            return;
          }
  
          // "Grupla" görünümü aktif ise veriyi yeni fonksiyona yönlendir.
          if (this._isGroupViewActive) {
            this._processGroupedData(data);
          } else {
            // "Grupla" aktif değilse, standart akışa devam et.
            const model = TransactionFetcher.formatJSONModel(data);
            model.setSizeLimit(999);
            this.byId("idTableReport").setModel(model);
            tableModels[this.mainFilterParams.I_TYPE] = data;
          }
  
          this.tryHideSideContent();
        },
        // Segmented Buttonlar için yapılan class ataması
        colorizeRows: function (table, props) {
          let oTableRows = table.getRows();
  
          oTableRows.forEach((row) => {
            let rowStatus = [];
            //* Eski Classları Temizleyen Fonks
            props.colorizes.forEach((colorize) => {
              row.removeStyleClass(colorize.CLASS);
            });
            //* Güncel Durumları Çeken Fonks
            rowStatus = props.colorizeKeys.reduce((arr, key) => {
              let bindingContext = row.getBindingContext(props.colorizeContext);
              if (bindingContext) {
                arr.push(bindingContext.getProperty(key));
              } else {
                // Handle the case when binding context is null
                arr.push(null); // or any default value you want to use
              }
              return arr;
            }, []);
  
            //* Durumlara Göre Class Ataması Yapan Fonks
            if (props.compareType == "OR") {
              props.colorizes.forEach((colorize) => {
                if (
                  rowStatus.some((rowStatus) => rowStatus == colorize.ROW_COLOR)
                ) {
                  row.addStyleClass(colorize.CLASS);
                }
              });
            } else if (props.compareType == "AND") {
              props.colorizes.forEach((colorize) => {
                if (
                  rowStatus.every((rowStatus) => rowStatus == colorize.ROW_COLOR)
                ) {
                  row.addStyleClass(colorize.CLASS);
                }
              });
            }
          });
        },
  
        onRowsUpdatedColor: function () {
          this.colorizeRows(this.byId("idTableReport"), {
            colorizeKeys: ["ROW_COLOR"],
            colorizeContext: undefined,
            compareType: "OR",
            colorizes: [
              { ROW_COLOR: "BLUE", CLASS: "backgroundBlue" },
              { ROW_COLOR: "RED", CLASS: "backgroundRed" },
              { ROW_COLOR: "GREEN", CLASS: "backgroundGreen" },
            ],
          });
        },
        onPressPeriodic: function () {
          let type = this.getView().byId("idPeriodicButton").getType();
          if (type == "Default") {
            this.getView().byId("idPeriodicButton").setType("Emphasized");
            this.byId("idColumnPlant").setVisible(false);
            this.byId("idColumnSKU2").setVisible(true);
            this.byId("idColumnWorkCenter2").setVisible(true);
            this.byId("idColumnWorkCenter").setVisible(false);
            this.byId("idColumnWorkCenterTeam").setVisible(false);
            this.byId("idColumnDate").setVisible(false);
            this.byId("idColumnShift").setVisible(true);
            this.byId("idColumnSKU1").setVisible(false);
            this.byId("idColumnTargetPlannedProduction").setVisible(true);
            this.byId("idColumnActualProductionUnit").setVisible(true);
            this.byId("idColumnReasonCode").setVisible(true);
            this.byId("idColumnType").setVisible(true);
            this.byId("idColumnSumStoppageByType").setVisible(true);
            this.byId("idColumnTotalDowntime").setVisible(true);
            this.byId("idColumnTargetProduction").setVisible(true);
            this.byId("idColumnOee").setVisible(false);
            this.byId("idColumnAvailability").setVisible(false);
            this.byId("idColumnPerformance").setVisible(false);
            this.byId("idColumnQuality").setVisible(false);
            this.byId("idColumnTotalScheduluedCapacity").setVisible(false);
            this.byId("idColumnTotalNetWorkingDuration").setVisible(false);
            this.byId("idColumnTotalDowntime2").setVisible(false);
            this.byId("idColumnTotalScheduledDowntime").setVisible(false);
            this.byId("idColumnTotalUnscheduledDowntime").setVisible(false);
            this.byId("idColumnTargetProduction2").setVisible(false);
            this.byId("idTargetSpeedColumn").setVisible(false);
            this.byId("idActualSpeedColumn").setVisible(false);
            this.byId("idActualProductionUnit").setVisible(false);
            this.byId("idActualProductionSKU").setVisible(false);
            this.byId("idActualProductionTne").setVisible(false);
            this.byId("idOperatorColumn").setVisible(false);
            this.getView().byId("idTableReport").setModel("");
            this.onPressOpenFilter();
          } else {
            this.getView().byId("idPeriodicButton").setType("Default");
            this.byId("idColumnPlant").setVisible(true);
            this.byId("idColumnWorkCenter").setVisible(true);
            this.byId("idColumnSKU2").setVisible(false);
            this.byId("idColumnWorkCenter2").setVisible(false);
            this.byId("idColumnWorkCenterTeam").setVisible(true);
            this.byId("idColumnDate").setVisible(true);
            this.byId("idColumnShift").setVisible(false);
            this.byId("idColumnSKU1").setVisible(true);
            this.byId("idColumnTargetPlannedProduction").setVisible(false);
            this.byId("idColumnActualProductionUnit").setVisible(false);
            this.byId("idColumnReasonCode").setVisible(false);
            this.byId("idColumnType").setVisible(false);
            this.byId("idColumnSumStoppageByType").setVisible(false);
            this.byId("idColumnTotalDowntime").setVisible(false);
            this.byId("idColumnTargetProduction").setVisible(false);
            this.byId("idColumnOee").setVisible(true);
            this.byId("idColumnAvailability").setVisible(true);
            this.byId("idColumnPerformance").setVisible(true);
            this.byId("idColumnQuality").setVisible(true);
            this.byId("idColumnTotalScheduluedCapacity").setVisible(true);
            this.byId("idColumnTotalNetWorkingDuration").setVisible(true);
            this.byId("idColumnTotalDowntime2").setVisible(true);
            this.byId("idColumnTotalScheduledDowntime").setVisible(true);
            this.byId("idColumnTotalUnscheduledDowntime").setVisible(true);
            this.byId("idColumnTargetProduction2").setVisible(true);
            this.byId("idTargetSpeedColumn").setVisible(true);
            this.byId("idActualSpeedColumn").setVisible(true);
            this.byId("idActualProductionUnit").setVisible(true);
            this.byId("idActualProductionSKU").setVisible(true);
            this.byId("idActualProductionTne").setVisible(true);
            this.byId("idOperatorColumn").setVisible(true);
          }
  
          filterController.getPeriodicData(
            this.getView().byId("idPeriodicButton").getType()
          );
        },
  
        getErrorData: function (getNewData = true, data) {
          if (!data) return;
          const trxPath =
            "MES/REPORTS/skuBasedOEEReport/T_COEFFICENT_TART_SPEED_POPUP";
  
          data.I_TYPE = this.tableType;
          if (tableModels[data.I_TYPE] == undefined || getNewData) {
            TransactionFetcher.async(
              trxPath,
              data,
              "O_JSON",
              this.getErrorDataCB,
              this,
              "GET"
            );
          } else {
            this.getErrorDataCB(tableModels[data.I_TYPE]);
          }
        },
  
        getErrorDataCB: function (data) {
          if (data[1] == "E") {
            MessageBox.error(data[0]);
          } else {
            const model = TransactionFetcher.formatJSONModel(data);
            model.setSizeLimit(999);
            Fragment.byId("Z_ERROR_FRAGMENT", "idFragmentErrorTable").setModel(
              model
            );
            tableModels[data] = data;
          }
        },
        masterDataEdit: function (channelId, sEventId, oData) {
          this.errorFragment.open();
          this.getErrorData(true, oData);
        },
  
        onPressUpdate: async function (oEvent) {
          const data = oEvent.getSource().getBindingContext().getObject();
          const response = await TransactionFetcher.sync(
            "MES/REPORTS/skuBasedOEEReport/T_UPDATE_PARAMETERS_PRODUCTION",
            {
              I_AUFNR: data.AUFNR,
              I_CHARNAME: data.CHARNAME,
              I_CHARVALUE: data.CHARVALUE,
            },
            "O_JSON"
          );
          if (response[1] == "E") {
            MessageBox.error(response[0]);
          } else {
            this.getErrorData();
            const message = this.getText("updateMessage");
            MessageToast.show(message);
          }
        },
  
        onSelectionChangeTable: function ($oEvent) {
            let periodic = this.getView().byId("idPeriodicButton").getType();
            if (periodic === "Emphasized") {
                this.getView().byId("idPeriodicButton").setType("Default");
            }
            filterController.getPeriodicData(
                this.getView().byId("idPeriodicButton").getType()
            );

            const key = $oEvent.getSource().getSelectedKey();

            // 1. Durumları ve Veri Tipini Ayarla
            this._isGroupViewActive = (key === "group");

            // Footer buton görünürlüğünü güncelle
            const oGetDurusBtn = this.byId("idGetDurusDetayButton");
            if (oGetDurusBtn) {
              // Sadece "shift" seçildiğinde görünür, diğerlerinde gizli
              oGetDurusBtn.setVisible(key === "shift");
            }

            if (key === "group") {
                this.tableType = "workcenter";
            } else {
                this.tableType = key;
            }

            // 2. Filtre Barının Görünürlüğünü Ayarla
            this.byId("idGroupBar").setVisible(this._isGroupViewActive);

            // 3. Kolon Görünürlüklerini Temiz bir Switch-Case ile Ayarla
            // Önce tüm OEE kolonlarını görünür yapıp sonra istenmeyeni gizlemek daha kolay yönetilebilir.
            this.byId("idColumnPlant").setVisible(true);
            this.byId("idColumnWorkCenter").setVisible(true);
            this.byId("idColumnWorkCenterTeam").setVisible(true);
            this.byId("idColumnDate").setVisible(true);
            this.byId("idColumnShift").setVisible(true);
            this.byId("idColumnSKU1").setVisible(true);
            this.byId("idColumnSKU2").setVisible(true);
            this.byId("idColumnOee").setVisible(true); // DÜZELTME: 'OEE' büyük harften 'Oee' küçük harfe çevrildi.
            this.byId("idColumnAvailability").setVisible(true);
            this.byId("idColumnPerformance").setVisible(true);
            this.byId("idColumnQuality").setVisible(true);
            this.byId("idColumnTotalScheduluedCapacity").setVisible(true);
            this.byId("idColumnTotalNetWorkingDuration").setVisible(true);
            this.byId("idColumnTotalDowntime2").setVisible(true);
            this.byId("idColumnTotalScheduledDowntime").setVisible(true);
            this.byId("idColumnTotalUnscheduledDowntime").setVisible(true);
            this.byId("idColumnTargetProduction2").setVisible(true);
            this.byId("idTargetSpeedColumn").setVisible(true);
            this.byId("idActualSpeedColumn").setVisible(true);
            this.byId("idActualProductionUnit").setVisible(true);
            this.byId("idActualProductionSKU").setVisible(true);
            this.byId("idActualProductionTne").setVisible(true);
            this.byId("idOperatorColumn").setVisible(true);

            // Sadece periyodik raporda görünen eski kolonları her zaman gizle
            this.byId("idColumnTargetPlannedProduction").setVisible(false);
            this.byId("idColumnReasonCode").setVisible(false);
            this.byId("idColumnType").setVisible(false);
            this.byId("idColumnSumStoppageByType").setVisible(false);
            this.byId("idColumnTotalDowntime").setVisible(false);
            this.byId("idColumnTargetProduction").setVisible(false);
            this.byId("idColumnWorkCenter2").setVisible(false);


            switch (key) {
                case "group":
                    this.byId("idColumnWorkCenter").setVisible(false);
                    this.byId("idColumnShift").setVisible(false);
                    this.byId("idColumnSKU1").setVisible(false);
                    this.byId("idColumnSKU2").setVisible(false);
                    this.byId("idTargetSpeedColumn").setVisible(false);
                    this.byId("idColumnDate").setVisible(false);
                    this.byId("idColumnPlant").setVisible(false);
                    this.byId("idActualProductionTne").setVisible(false);
                    this.byId("idActualProductionSKU").setVisible(false);
                    this.byId("idOperatorColumn").setVisible(false);
                    break;
                case "sku":
                    this.byId("idColumnWorkCenterTeam").setVisible(false);
                    this.byId("idColumnSKU2").setVisible(false);
                    break;
                case "shift":
                    this.byId("idColumnWorkCenterTeam").setVisible(false);
                    this.byId("idColumnSKU1").setVisible(false);
                    this.byId("idColumnSKU2").setVisible(false);
                    this.byId("idOperatorColumn").setVisible(false);
                    break;
                case "workcenter":
                    this.byId("idColumnShift").setVisible(false);
                    this.byId("idColumnWorkCenterTeam").setVisible(false);
                    this.byId("idColumnSKU1").setVisible(false);
                    this.byId("idColumnSKU2").setVisible(false);
                    this.byId("idActualProductionSKU").setVisible(false);
                    break;
                case "workcenterteam":
                    this.byId("idColumnWorkCenter").setVisible(false);
                    this.byId("idColumnShift").setVisible(false);
                    this.byId("idColumnSKU1").setVisible(false);
                    this.byId("idColumnSKU2").setVisible(false);
                    this.byId("idActualProductionSKU").setVisible(false);
                    break;
                case "production":
                    this.byId("idColumnWorkCenter").setVisible(false);
                    this.byId("idColumnShift").setVisible(false);
                    this.byId("idColumnWorkCenterTeam").setVisible(false);
                    this.byId("idColumnSKU1").setVisible(false);
                    this.byId("idTargetSpeedColumn").setVisible(false);
                    this.byId("idActualSpeedColumn").setVisible(false);
                    this.byId("idActualProductionSKU").setVisible(false);
                    this.byId("idColumnSKU2").setVisible(false);
                    break;
            }

            // 4. Veriyi Çek
            this.getTableData(true);
        },
  
        /**
         * Verilen satır dizisini (tek bir iş merkezine ait) birleştirerek tek bir OEE sonucu hesaplar.
         * @private
         * @param {Array} aRowsForWorkCenter - Belirli bir iş merkezine ait veri satırları dizisi.
         * @returns {object} Birleştirilmiş OEE verilerini içeren obje.
         */
 

_aggregateOeeData: function (aRowsForWorkCenter) {
  // Eğer satır dizisi boşsa veya yoksa null döndür
  if (!aRowsForWorkCenter || aRowsForWorkCenter.length === 0) {
    return null;
  }

  // Hesaplamalar için gerekli tüm toplam değişkenleri başlatıyoruz
  let totalPlannedTime = 0;             // Vardiya toplam süresi
  let totalOperatingTime = 0;           // Net çalışma süresi
  let totalProductionQty = 0;           // Gerçek üretilen toplam adet
  let totalTargetProduction = 0;        // Hedeflenen toplam üretim
  let totalScheduledDowntime = 0;       // Planlı duruş süresi
  let totalUnscheduledDowntime = 0;     // Plansız duruş süresi
  let totalDowntime = 0;                // Toplam duruş süresi
  let totalActualSpeedSum = 0;          // Gerçek hızların toplamı
  let totalActualSpeedCount = 0;        // Geçerli hız verisi olan satır sayısı

  // Tüm satırları döngü ile gezerek toplamları hesaplıyoruz
  aRowsForWorkCenter.forEach(row => {
    // Vardiya süresi toplamı
    totalPlannedTime += parseFloat(row.TTL_SCH_CAP) || 0;

    // Net çalışma süresi toplamı
    totalOperatingTime += parseFloat(row.TTL_NET_WRK_DRT) || 0;

    // Gerçek üretim adedi toplamı
    totalProductionQty += parseFloat(row.ACT_PROD_UNIT) || 0;

    // Hedef üretim adedi toplamı
    totalTargetProduction += parseFloat(row.TARGET_PRODUCTION) || 0;

    // Duruş sürelerinin toplamları
    totalScheduledDowntime += parseFloat(row.TTL_SCH_DWNTM) || 0;
    totalUnscheduledDowntime += parseFloat(row.TTL_UNSCH_DWNTM) || 0;
    totalDowntime += parseFloat(row.TTL_DWNTM) || 0;

    // Gerçek hız varsa ortalama için toplanıyor
    const speed = parseFloat(row.ACTUAL_SPEED);
    if (!isNaN(speed)) {
      totalActualSpeedSum += speed;
      totalActualSpeedCount++;
    }
  });

  // Kullanılırlık hesaplanıyor: Net süre / Planlanan süre
  let availability = 0;
  if (totalPlannedTime > 0) {
    availability = (totalOperatingTime / totalPlannedTime) * 100;
  }

  // Performans hesaplanıyor: Gerçek üretim / Hedef üretim
  let performance = 0;
  if (totalTargetProduction > 0) {
    performance = (totalProductionQty / totalTargetProduction) * 100;
  }

  // Kalite sabit: Şu an %100 olarak alınıyor
  const quality = 100;

  // OEE hesaplanıyor: 3 bileşenin çarpımı / 10000 (yüzdelik normalize)
  const oee = (availability * performance * quality) / 10000;

  // Sonuç objesi oluşturuluyor, tabloya bastığımız tüm alanları içeriyor
  const oResult = {
    // Grup anahtarları
    ARBPL: aRowsForWorkCenter[0].ARBPL,          // İş yeri
    TEAM: aRowsForWorkCenter[0].ARBPL,           // Takım adı (aynı iş yeri)

    // KPI değerleri
    AVAILABILITY: availability.toFixed(1),       // Kullanılırlık
    PERFORMANCE: performance.toFixed(1),         // Performans
    QUALITY: quality.toFixed(1),                 // Kalite (sabit)
    OEE: oee.toFixed(1),                         // OEE sonucu

    // Yardımcı üretim metrikleri
    ACT_PROD_UNIT: totalProductionQty,           // Toplam üretim adedi
    TARGET_PRODUCTION: totalTargetProduction,    // Hedeflenen üretim
    TTL_NET_WRK_DRT: totalOperatingTime,         // Net çalışma süresi
    TTL_SCH_CAP: totalPlannedTime,               // Planlanan süre
    TTL_SCH_DWNTM: totalScheduledDowntime,       // Planlı duruş
    TTL_UNSCH_DWNTM: totalUnscheduledDowntime,   // Plansız duruş
    TTL_DWNTM: totalDowntime,                    // Toplam duruş
    TOTAL_TIME: totalPlannedTime + totalScheduledDowntime, // Vardiya + planlı duruş

    // Ortalama gerçek hız (ACTUAL_SPEED)
    ACTUAL_SPEED: totalActualSpeedCount > 0
      ? (totalActualSpeedSum / totalActualSpeedCount).toFixed(0)
      : "0.00"
  };

  // Hesaplanmış sonucu geri döndür
  return oResult;
},




        onGroupFilterPress: function () {
          const aSelectedKeys = this.byId("idGroupComboBox").getSelectedKeys();
  
          // Eğer hiç iş yeri seçilmemişse, tüm veriyi tekrar gruplayarak göster
          if (!aSelectedKeys || aSelectedKeys.length === 0) {
            // Bu kısım, _processGroupedData'daki tablo doldurma mantığının aynısıdır.
            const oGroupedByWorkCenter = this._oRawGroupData.reduce(
              (groups, item) => {
                const group = groups[item.ARBPL] || [];
                group.push(item);
                groups[item.ARBPL] = group;
                return groups;
              },
              {}
            );
  
            const aAggregatedResults = [];
            for (const workCenterId in oGroupedByWorkCenter) {
              aAggregatedResults.push(
                this._aggregateOeeData(oGroupedByWorkCenter[workCenterId])
              );
            }
            const oInitialModel = new JSONModel(aAggregatedResults);
            this.byId("idTableReport").setModel(oInitialModel);
            return;
          }
  
          // Eğer en az bir iş yeri seçilmişse:
          if (!this._oRawGroupData) {
            MessageBox.error(
              "Filtreleme için ana veri bulunamadı. Lütfen görünümü yenileyin."
            );
            return;
          }
  
          // 1. Ana veriyi, sadece seçilen iş yerlerini içerecek şekilde filtrele
          const aFilteredRows = this._oRawGroupData.filter((row) =>
            aSelectedKeys.includes(row.ARBPL)
          );
  
          // 2. Filtrelenmiş bu veriyi tek bir satır olarak birleştir (mevcut helper fonksiyonumuzu kullanarak)
          const oAggregatedResult = this._aggregateOeeData(aFilteredRows);
  
          if (oAggregatedResult) {
            // 3. İş yeri adını "Group" olarak hard-coded ata
            oAggregatedResult.TEAM = "Group";
            oAggregatedResult.ARBPL = "Group";
  
            // 4. Sonucu, içinde tek bir obje olan bir diziye koyup tabloya bas
            const oFinalModel = new JSONModel([oAggregatedResult]);
            this.byId("idTableReport").setModel(oFinalModel);
          }
        },
        /**
   /**
           * "Grupla" görünümü için gelen ham veriyi işler, birleştirir ve tabloya basar.
           * Ayrıca bu esnada ComboBox için iş yeri listesini de oluşturur.
           * @private
           * @param {Array} aSuccessData - getTableDataCB'den gelen başarılı yanıt verisi.
           */
        _processGroupedData: function (aSuccessData) {
          try {
            const oRawData = aSuccessData[0];
            const aAllRows = oRawData.Rowsets.Rowset[0].Row;
  
            // YENİ EKLENEN SATIR: Ham veriyi daha sonra filtrelemek için sakla
            this._oRawGroupData = aAllRows;
  
            // --- COMBOBOX DOLDURMA MANTIĞI ---
            const aWorkCenterSet = new Set(aAllRows.map((row) => row.ARBPL));
            const aWorkCenterList = Array.from(aWorkCenterSet).map((sArbpl) => {
              return { id: sArbpl, name: sArbpl };
            });
            const oComboBox = this.byId("idGroupComboBox");
            oComboBox.destroyItems();
            aWorkCenterList.forEach((oWorkCenter) => {
              oComboBox.addItem(
                new sap.ui.core.Item({
                  key: oWorkCenter.id,
                  text: oWorkCenter.name,
                })
              );
            });
  
            // --- TABLO İÇİN MATEMATİKSEL HESAPLAMA (Devamı) ---
            const oGroupedByWorkCenter = aAllRows.reduce((groups, item) => {
              const group = groups[item.ARBPL] || [];
              group.push(item);
              groups[item.ARBPL] = group;
              return groups;
            }, {});
  
            const aAggregatedResults = [];
            for (const workCenterId in oGroupedByWorkCenter) {
              const aggregatedData = this._aggregateOeeData(
                oGroupedByWorkCenter[workCenterId]
              );
              if (aggregatedData) {
                aAggregatedResults.push(aggregatedData);
              }
            }
  
            const oAggregatedModel = new JSONModel(aAggregatedResults);
            oAggregatedModel.setSizeLimit(999);
            this.byId("idTableReport").setModel(oAggregatedModel);
          } catch (error) {
            MessageBox.error(
              "Grup verisi işlenirken bir hata oluştu: " + error.message
            );
            this.byId("idTableReport").setModel(new JSONModel([]));
          }
        },
        onGetDurusDetayPress: function () {
          const oTable = this.byId("idTableReport");
          const iSelected = oTable.getSelectedIndex ? oTable.getSelectedIndex() : -1;
          if (iSelected < 0) {
            MessageBox.error("Lütfen bir satır seçin.");
            return;
          }

          const oContext = oTable.getContextByIndex(iSelected);
          if (!oContext) {
            MessageBox.error("Seçili satırın verisine ulaşılamıyor.");
            return;
          }

          const oRow = oContext.getObject();

          // Anahtarları esnek bulmak için yardımcı fonksiyon
          const findKeyContains = (obj, fragment) => {
            if (!obj) return null;
            const key = Object.keys(obj).find((k) =>
              k && k.toUpperCase().includes(fragment.toUpperCase())
            );
            return key || null;
          };

          const arbplKey = findKeyContains(oRow, "ARBPL") || "ARBPL";
          const dateKey = findKeyContains(oRow, "DATE") || findKeyContains(oRow, "DAY") || "DATE";
          const plantKey =
            findKeyContains(oRow, "WERKS") ||
            findKeyContains(oRow, "PLANT") ||
            findKeyContains(oRow, "I_PLANT") ||
            null;
          const shiftKey = findKeyContains(oRow, "SHIFT") || "SHIFT";

          const payload = {
            I_ARBPL: oRow[arbplKey] || oRow.I_ARBPL || "",
            I_DATE: oRow[dateKey] || oRow.I_DATE || "",
            I_PLANT:
              (plantKey ? (oRow[plantKey] || "") : "") ||
              (this.mainFilterParams && (this.mainFilterParams.I_PLANT || this.mainFilterParams.PLANT)) ||
              "",
            I_SHIFT: oRow[shiftKey] || oRow.I_SHIFT || "",
          };

          if (!payload.I_PLANT) {
            MessageBox.error("Plant (WERKS) bilgisi bulunamadı. Satır verisini veya filtreyi kontrol edin.");
            return;
          }

          // Fragment oluştur / bağımlılık ekle
          if (!this._shiftStoppageFragment) {
            this._shiftStoppageFragment = sap.ui.xmlfragment(
              "SHIFT_STOPPAGE_FRAGMENT",
              "oeeReport.view.fragments.shifStoppageList",
              this
            );
            this.getView().addDependent(this._shiftStoppageFragment);
            this._shiftStoppageDialog = Fragment.byId("SHIFT_STOPPAGE_FRAGMENT", "shiftStoppageDialog") || null;
          }

          // DON'T open dialog here. Set an empty named model so binding exists (important if fragment uses "stoppage>" bindings)
          const emptyModel = new JSONModel({ Rowsets: { Rowset: [ { Row: [] } ] } });
          emptyModel.setSizeLimit(0);
          // set named model on view AND on table as fallback
          this.getView().setModel(emptyModel, "stoppage");
          const oFragTable = Fragment.byId("SHIFT_STOPPAGE_FRAGMENT", "idShiftStoppageTable");
          if (oFragTable) {
            oFragTable.setModel(emptyModel, "stoppage");
            oFragTable.setBusy(true);
          }

          // 2) Backend çağrısı
          const trxPath = "MES/REPORTS/skuBasedOEEReport/DOWNTIMEUPDATE/GET_SHIFT_LIST";
          oTable.setBusy(true);
          TransactionFetcher.async(
            trxPath,
            payload,
            "O_JSON",
            this.onGetDurusDetayCB,
            this,
            "GET"
          );
        },

        onGetDurusDetayCB: function (data) {
          // tablo ve fragment busy'lerini kapat
          this.byId("idTableReport").setBusy(false);
          if (this._shiftStoppageFragment) {
            const oFragTableBusy = Fragment.byId("SHIFT_STOPPAGE_FRAGMENT", "idShiftStoppageTable");
            if (oFragTableBusy) {
              oFragTableBusy.setBusy(false);
            }
          }

          console.log("DEBUG onGetDurusDetayCB -> raw data:", data);
          if (!data) {
            MessageBox.error("Servisten yanıt alınamadı.");
            return;
          }
          if (data[1] === "E") {
            MessageBox.error(data[0]);
            return;
          }

          const parsedModel = TransactionFetcher.formatJSONModel(data);
          const parsedData = parsedModel && parsedModel.getData ? parsedModel.getData() : null;

          try {
            const rs = parsedData && parsedData.Rowsets && parsedData.Rowsets.Rowset;
            const normalizedRowsets = Array.isArray(rs) ? rs : rs ? [rs] : [];
            const rows = [];

            normalizedRowsets.forEach(r => {
              if (!r) return;
              if (Array.isArray(r.Row)) {
                rows.push(...r.Row);
              } else if (r.Row) {
                rows.push(r.Row);
              }
            });

            console.log("DEBUG onGetDurusDetayCB -> extracted rows count:", rows.length);

            const oForTableModel = new JSONModel({
              Rowsets: { Rowset: [ { Row: rows } ] }
            });
            oForTableModel.setSizeLimit(999);

            // set named model and on fragment/table then open dialog AFTER model is set
            this.getView().setModel(oForTableModel, "stoppage");
            if (this._shiftStoppageFragment) {
              this._shiftStoppageFragment.setModel(oForTableModel);
            }
            const oFragTable2 = Fragment.byId("SHIFT_STOPPAGE_FRAGMENT", "idShiftStoppageTable");
            if (oFragTable2) {
              oFragTable2.setModel(oForTableModel, "stoppage");
              const oBinding = oFragTable2.getBinding("items");
              if (oBinding) {
                console.log("onGetDurusDetayCB -> items binding path:", oBinding.getPath());
                oBinding.refresh(true);
              }
            }

            // open dialog only after model set
            const oDialog = this._shiftStoppageDialog || Fragment.byId("SHIFT_STOPPAGE_FRAGMENT", "shiftStoppageDialog");
            if (oDialog && typeof oDialog.open === "function") {
              oDialog.open();
              this._shiftStoppageDialog = oDialog;
            } else {
              MessageBox.error("Diyalog açılamadı (shiftStoppageDialog).");
            }

            MessageToast.show("Vardiya duruş listesi yüklendi.");
          } catch (err) {
            console.error("Normalize rows error:", err);
          }
        },

        // footer edit butonuna handler
        onShiftEditPress: function () {
          // Placeholder: düzenleme işlemini burada implement edin
          MessageToast.show("Edit düğmesine basıldı.");
        },

        // fragment'i kapatmak için eklendi (güvenli şekilde Fragment.byId kullan)
        onCloseShiftStoppage: function () {
          // Öncelik: cached dialog referansı
          const oDialog =
            this._shiftStoppageDialog ||
            Fragment.byId("SHIFT_STOPPAGE_FRAGMENT", "shiftStoppageDialog");

          if (oDialog && typeof oDialog.close === "function") {
            oDialog.close();
            return;
          }

          // fallback: fragment root olabilir, ancak fragment root'un close() yoksa hata vermeyelim
          if (this._shiftStoppageFragment && typeof this._shiftStoppageFragment.close === "function") {
            this._shiftStoppageFragment.close();
            return;
          }

          // Eğer hiçbir şey bulunamadıysa sessizce dön veya logla
          // console.warn("Shift stoppage dialog not found to close");
        },
      });
    }
  );
