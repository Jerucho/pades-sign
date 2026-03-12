module.exports = {
  flowFile: 'flows.json',
  uiPort: process.env.PORT || 1880,
  disableEditor: false,
  functionExternalModules: false,
  functionGlobalContext: {
    PdfSigner: require('/opt/pdf-firma/src/index.js'),
  },
  editorTheme: {
    projects: {
      enabled: false,
    },
  },
};
