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
          if (!aRowsForWorkCenter || aRowsForWorkCenter.length === 0) {
            return null;
          }
  
          // Adım 1: Toplanacak yeni alanları ekle
          const oAggregatedTotals = aRowsForWorkCenter.reduce(
            (totals, row) => {
              // Mevcut toplamlar
              totals.totalPlannedTime += parseFloat(row.TTL_SCH_CAP) || 0;
              totals.totalOperatingTime += parseFloat(row.TTL_NET_WRK_DRT) || 0;
              totals.totalProductionQty += parseFloat(row.ACT_PROD_UNIT) || 0;
              const theoreticalProductionForDay =
                (parseFloat(row.TTL_NET_WRK_DRT) || 0) *
                (parseFloat(row.TARGET_SPEED) || 0);
              totals.totalTheoreticalQty += theoreticalProductionForDay;
  
              // --- YENİ EKLENEN TOPLAMLAR ---
              totals.totalTargetProduction +=
                parseFloat(row.TARGET_PRODUCTION) || 0;
              totals.totalScheduledDowntime += parseFloat(row.TTL_SCH_DWNTM) || 0;
              totals.totalUnscheduledDowntime +=
                parseFloat(row.TTL_UNSCH_DWNTM) || 0;
              totals.totalDowntime += parseFloat(row.TTL_DWNTM) || 0;
  
              // Ağırlıklı ortalama hız için hesaplama
              const weightedSpeed =
                (parseFloat(row.ACTUAL_SPEED) || 0) *
                (parseFloat(row.TTL_NET_WRK_DRT) || 0);
              totals.totalWeightedSpeedSum += weightedSpeed;
  
              return totals;
            },
            {
              // Başlangıç değerlerini tanımla
              totalPlannedTime: 0,
              totalOperatingTime: 0,
              totalProductionQty: 0,
              totalTheoreticalQty: 0,
              totalTargetProduction: 0,
              totalScheduledDowntime: 0,
              totalUnscheduledDowntime: 0,
              totalDowntime: 0,
              totalWeightedSpeedSum: 0,
            }
          );
  
          // Adım 2: Nihai sonuç objesini yeni alanlarla oluştur
          const oResult = {
            // Mevcut Alanlar
            ARBPL: aRowsForWorkCenter[0].ARBPL,
            TEAM: aRowsForWorkCenter[0].ARBPL,
            AVAILABILITY: 0,
            PERFORMANCE: 0,
            QUALITY: 100,
            OEE: 0,
  
            // --- YENİ EKLENEN ALANLAR (RAPORDA GÖSTERİLECEK) ---
            ACT_PROD_UNIT: oAggregatedTotals.totalProductionQty, // Üretilen Miktar
            TARGET_PRODUCTION: oAggregatedTotals.totalTargetProduction, // Üretilmesi Gereken
            TTL_NET_WRK_DRT: oAggregatedTotals.totalOperatingTime, // Toplam Net Çalışma
            TTL_SCH_CAP: oAggregatedTotals.totalPlannedTime, // Vardiya Süresi
            TTL_SCH_DWNTM: oAggregatedTotals.totalScheduledDowntime, // Planlı Duruş
            TTL_UNSCH_DWNTM: oAggregatedTotals.totalUnscheduledDowntime, // Plansız Duruş
            TTL_DWNTM: oAggregatedTotals.totalDowntime, // Toplam Duruş
            TOTAL_TIME:
              oAggregatedTotals.totalPlannedTime +
              oAggregatedTotals.totalScheduledDowntime, // Toplam Zaman
            ACTUAL_SPEED: 0, // Ort. Hız (aşağıda hesaplanacak)
          };
  
          // Ağırlıklı ortalama hızı hesapla (sıfıra bölme hatasını engelle)
          if (oAggregatedTotals.totalOperatingTime > 0) {
            oResult.ACTUAL_SPEED =
              oAggregatedTotals.totalWeightedSpeedSum /
              oAggregatedTotals.totalOperatingTime;
          }
  
          // OEE bileşenlerini hesapla
          oResult.AVAILABILITY =
            oAggregatedTotals.totalPlannedTime > 0
              ? (oAggregatedTotals.totalOperatingTime /
                  oAggregatedTotals.totalPlannedTime) *
                100
              : 0;
          oResult.PERFORMANCE =
            oAggregatedTotals.totalTheoreticalQty > 0
              ? (oAggregatedTotals.totalProductionQty /
                  oAggregatedTotals.totalTheoreticalQty) *
                100
              : 0;
          oResult.OEE =
            (oResult.AVAILABILITY * oResult.PERFORMANCE * oResult.QUALITY) /
            10000;
  
          // Sonuçları formatla
          oResult.OEE = oResult.OEE.toFixed(1);
          oResult.AVAILABILITY = oResult.AVAILABILITY.toFixed(1);
          oResult.PERFORMANCE = oResult.PERFORMANCE.toFixed(1);
          oResult.ACTUAL_SPEED = oResult.ACTUAL_SPEED.toFixed(2);
  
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
      });
    }
  );
  