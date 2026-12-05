/* eslint-env browser */
const { register } = require('@adobe/uix-guest');

const extensionId = 'aem-assets-pdf-accessibility';

function isPdfSelection(resources) {
  return Array.isArray(resources) && resources.length > 0 &&
    resources.every(resource => typeof resource?.path === 'string' &&
      resource.path.startsWith('/content/dam/') && /\.pdf$/i.test(resource.path));
}

async function registerExtension() {
  const connection = await register({
    id: extensionId,
    metadata: { extensions: [{ extensionPoint: 'aem/assets/assetsview/1' }] },
    methods: {
      actionBar: {
        getActions({ context, resourceSelection }) {
          const resources = resourceSelection?.resources;
          if (!['assets', 'collections', 'recent', 'search'].includes(context) || !isPdfSelection(resources)) return [];
          const assetPaths = [...new Set(resources.map(resource => resource.path))];
          return [{
            id: 'check-pdf-accessibility',
            label: 'Check PDF accessibility',
            icon: 'CheckmarkCircle',
            onClick: async () => {
              try {
                await connection.host.modal.openDialog({
                  title: 'PDF accessibility',
                  contentUrl: '/pdf-accessibility-extension.html#checker',
                  size: 'L',
                  payload: assetPaths.length === 1 ? { assetPath: assetPaths[0] } : { assetPaths },
                });
              } catch (error) {
                console.error('Unable to open the PDF accessibility dialog.');
                await connection.host.toast.display({
                  variant: 'negative', message: 'Unable to open the PDF accessibility checker. Try again.',
                });
              }
            },
          }];
        },
        getHiddenBuiltInActions: () => [],
        overrideBuiltInAction: () => false,
      },
      detailSidePanel: {
        getPanels: () => [{
          id: 'pdf-accessibility',
          tooltip: 'PDF accessibility',
          title: 'PDF accessibility',
          icon: 'CheckmarkCircle',
          contentUrl: '/pdf-accessibility-extension.html#panel',
          reloadOnThemeChange: false,
        }],
      },
      quickActions: {
        getHiddenBuiltInActions: () => [],
        overrideBuiltInAction: () => false,
      },
    },
  });
  return connection;
}

module.exports = { extensionId, isPdfSelection, registerExtension };
