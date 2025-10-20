sap.ui.define(
    [
        "COMMON/abstract/Controller",
        "sap/ui/model/json/JSONModel",
        "sap/m/MessageToast",
        "sap/m/MessageBox",
        "sap/ui/core/Fragment",
        "oeeReport/model/formatter",
        "COMMON/transactionFetcher",
        "sap/ui/model/Filter",
        "sap/ui/model/FilterOperator",
        "COMMON/outerNavigator",
        "COMMON/userInfoHelper",
        "sap/ui/core/ValueState",
    ],
    function (
        Controller,
        JSONModel,
        MessageToast,
        MessageBox,
        Fragment,
        Formatter,
        TransactionFetcher,
        Filter,
        FilterOperator,
        OuterNavigator,
        UserInfoHelper,
        ValueState
    ) {
        "use strict";
        let gType;
        return Controller.extend("oeeReport.controller.Filter", {
            formatter: Formatter,
            onInit: async function () {
                await Controller.prototype.onInit.apply(this, arguments);
                
                this.setCurrentDay();
                this.getView().byId("idComboBoxSite").setSelectedKey(this.SITE)

                    
                
                this.getWorkCenters();
                this.setCurrentMonthRange();
            },
        
            setCurrentDay: function () {
                /** @type string */
                const urlDay = UserInfoHelper.getURIData().DATE;
                const urlDate = new Date(urlDay?.substring(4, 8), parseInt(urlDay?.substring(2, 4)) - 1, urlDay?.substring(0, 2));

                const today = urlDate instanceof Date && !isNaN(urlDate) ? urlDate : new Date(Date.now());
                this.byId("idDatePicker").setDateValue(today);
            },
            
            onPressMasterDataEdit: function() {
                let dateStart = this.getView()
                    .byId("idDateRangeSelectionFilter")
                    ?.getDateValue();
                let dateEnd = this.getView()
                    .byId("idDateRangeSelectionFilter")
                    ?.getSecondDateValue();
                const site = this.byId("idComboBoxSite").getSelectedKey();

                if (!dateStart && !dateEnd) {
                    this.byId("idMessageStrip").setText(
                        this.getOwnerComponent().getText("mustbevaliddaterange")
                    );
                    this.byId("idMessageStrip").setVisible(true);

                    return;
                }
                if (!site) {
                    this.byId("idMessageStrip").setText(
                        this.getOwnerComponent().getText("mustselectsite")
                    );
                    this.byId("idMessageStrip").setVisible(true);
                    return;
                }
                this.byId("idMessageStrip").close();
                dateStart = Formatter.dateFormatter(dateStart);
                dateEnd = Formatter.dateFormatter(dateEnd);
                const bus = sap.ui.getCore().getEventBus();
                bus.publish("open", "onMasterDataDetail",
                    {
                        I_START_DATE: dateStart,
                        I_END_DATE: dateEnd,
                        I_WERKS: site,
                        I_LANGUAGE: this.LANGUAGE,
                    })
                
            },
    

            setCurrentMonthRange: function () {
                let today = new Date(Date.now());
                let firstDayOfMonth = new Date(
                    today.getFullYear(),
                    today.getMonth(),
                    1
                );
                let lastDayOfMonth = new Date(
                    today.getFullYear(),
                    today.getMonth() + 1,
                    0
                );
                const dFilter = this.getView().byId(
                    "idDateRangeSelectionFilter"
                );
                dFilter.setDateValue(firstDayOfMonth);
                dFilter.setSecondDateValue(lastDayOfMonth);
            },

            getWorkCenters: function () {
                TransactionFetcher.async(
                    "MES/COMMON/ARBPL/T_GET_WERKS",
                    {},
                    "O_JSON",
                    this.getWorkCentersCB,
                    this,
                    "GET"
                );
            },
            getWorkCentersCB: function (data, scope) {
                if (data[1] == "E") {
                    MessageBox.error(data[0]);
                } else {
                    const model = TransactionFetcher.formatJSONModel(data);
                    model.setSizeLimit(999);
                    this.byId("idComboBoxSite").setModel(model);
                }
            },

            getGrouping: function (oContext) {
                return oContext.getProperty("DESCRIPTION");
            },

            getSiteHeader: function (oGroup) {
                return new sap.ui.core.SeparatorItem({
                    text: oGroup.key,
                });
            },

            onChangeSite($oEvent) {
                const items = $oEvent.getSource().getSelectedKey();
                if (!items) {
                    $oEvent.getSource().setValueState(ValueState.Error);
                } else {
                    $oEvent.getSource().setValueState(ValueState.None);
                }
            },
            getPeriodicData: function(type) {
                gType=type;
                if(type=='Default') {
                    this.getView().byId("idDatePicker").setVisible(false)
                    this.getView().byId("idButtonMasterDataEdit").setVisible(true)
                    this.getView().byId("idDateRangeSelectionFilter").setVisible(true)

                }else if(type=='Emphasized') {
                    this.getView().byId("idDatePicker").setVisible(true)
                    this.getView().byId("idDateRangeSelectionFilter").setVisible(false)
                    this.getView().byId("idButtonMasterDataEdit").setVisible(false)
                }
                

            },

            onChangeDate($oEvent) {
                const items = $oEvent.getParameter("value").split(" - ");
                if (items.length != 2) {
                    $oEvent.getSource().setValueState(ValueState.Error);
                } else {
                    $oEvent.getSource().setValueState(ValueState.None);
                }
            },
            

            onPressSearch() {
               

                let dateStart = this.getView()
                    .byId("idDateRangeSelectionFilter")
                    ?.getDateValue();
                let dateEnd = this.getView()
                    .byId("idDateRangeSelectionFilter")
                    ?.getSecondDateValue();
                const site = this.byId("idComboBoxSite").getSelectedKey();

                if (!dateStart && !dateEnd) {
                    this.byId("idMessageStrip").setText(
                        this.getOwnerComponent().getText("mustbevaliddaterange")
                    );
                    this.byId("idMessageStrip").setVisible(true);

                    return;
                }
                if (!site) {
                    this.byId("idMessageStrip").setText(
                        this.getOwnerComponent().getText("mustselectsite")
                    );
                    this.byId("idMessageStrip").setVisible(true);
                    return;
                }
                this.byId("idMessageStrip").close();
                dateStart = Formatter.dateFormatter(dateStart);
                dateEnd = Formatter.dateFormatter(dateEnd);
               
                if(gType=="Default") {
                    const data = {
                        I_START_DATE: dateStart,
                        I_END_DATE: dateEnd,
                        I_WERKS: site,
                        I_LANGUAGE: this.LANGUAGE,
                    };

                    const bus = sap.ui.getCore().getEventBus();
                    bus.publish("filter", "onFilter", data);
                }else if (gType=="Emphasized") {
                    let datePeriodic=this.getView()
                        .byId("idDatePicker")
                        .getValue();
                    if (!datePeriodic) {
                        this.byId("idMessageStrip").setText(
                            this.getOwnerComponent().getText("mustSelectDate")
                        );
                        this.byId("idMessageStrip").setVisible(true);
        
                        return;
                    }
                    let parts=datePeriodic.split('/')
                    let formattedDate = parts[2] + '-' + parts[1] + '-' + parts[0];
                    
                    
                    
                    const data = {
                        I_START_DATE: formattedDate,
                        I_END_DATE: formattedDate,
                        I_WERKS: site,
                        I_LANGUAGE: this.LANGUAGE,
                    };

                    const bus = sap.ui.getCore().getEventBus();
                    bus.publish("filter", "onFilter", data);

                }else if(!gType) {
                    const data = {
                        I_START_DATE: dateStart,
                        I_END_DATE: dateEnd,
                        I_WERKS: site,
                        I_LANGUAGE: this.LANGUAGE,
                    };

                    const bus = sap.ui.getCore().getEventBus();
                    bus.publish("filter", "onFilter", data);

                }
            },
        });
    }
);
