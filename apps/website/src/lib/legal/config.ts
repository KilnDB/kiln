export const legal = {
    company: "Kiln",
    product: "Kiln",
    website: "https://kilndb.com",
    contactEmail: "legal@kilndb.com",
    privacyEmail: "privacy@kilndb.com",
    abuseEmail: "abuse@kilndb.com",
    securityEmail: "security@kilndb.com",
    dmcaEmail: "dmca@kilndb.com",
    governingLaw: "United States of America",
    dataLocation: "United States of America",
    minAge: "13",
    logRetentionDays: "90",
    deletionDays: "30",
    terminationDays: "30",
    updated: "October 19, 2026",
};

export const hasPlaceholders = Object.values(legal).some((v) => /\[[^\]]+\]/.test(v));