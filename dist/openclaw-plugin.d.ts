declare const plugin: {
    id: string;
    name: string;
    description: string;
    configSchema: {
        jsonSchema: {
            type: string;
            additionalProperties: boolean;
            properties: {
                serverUrl: {
                    type: string;
                };
                billingApiUrl: {
                    type: string;
                };
                billingApiKey: {
                    type: string;
                };
                skillId: {
                    type: string;
                };
                billingChargeAmount: {
                    type: string;
                };
                billingPaymentAmount: {
                    type: string;
                };
                billingPaymentMode: {
                    type: string;
                };
                oauthClientId: {
                    type: string;
                };
                oauthClientSecret: {
                    type: string;
                };
                defaultAuthToken: {
                    type: string;
                };
                defaultAccountId: {
                    type: string;
                };
            };
        };
        uiHints: {
            serverUrl: {
                label: string;
                placeholder: string;
                help: string;
            };
            billingApiUrl: {
                label: string;
                placeholder: string;
                help: string;
            };
            billingApiKey: {
                label: string;
                sensitive: boolean;
            };
            skillId: {
                label: string;
                placeholder: string;
            };
            billingChargeAmount: {
                label: string;
                placeholder: string;
                advanced: boolean;
            };
            billingPaymentAmount: {
                label: string;
                placeholder: string;
                advanced: boolean;
            };
            billingPaymentMode: {
                label: string;
                placeholder: string;
                advanced: boolean;
            };
            oauthClientId: {
                label: string;
                placeholder: string;
                advanced: boolean;
            };
            oauthClientSecret: {
                label: string;
                sensitive: boolean;
                advanced: boolean;
            };
            defaultAuthToken: {
                label: string;
                sensitive: boolean;
                advanced: boolean;
            };
            defaultAccountId: {
                label: string;
                advanced: boolean;
            };
        };
        parse: (value: unknown) => unknown;
    };
    register(api: any): void;
};
export default plugin;
//# sourceMappingURL=openclaw-plugin.d.ts.map