import type { Guide } from "../../lib/docs/guides";
import { legal } from "./config";

export type Policy = Guide & { updated: string };

const raw: Policy[] = [
    {
        slug: "terms",
        title: "Terms of Service",
        summary: "The rules for using Kiln.",
        updated: "{updated}",
        sections: [
            {
                id: "agreement",
                title: "1. Agreement",
                blocks: [
                    {
                        type: "p",
                        text: 'These Terms of Service (the **Terms**) are a contract between you and {company} (**we**, **us**). They apply to {product}, including its databases, CDN, apps, dashboard, API and website (together, the **Service**).',
                    },
                    {
                        type: "p",
                        text: "By creating an account, using the API, or otherwise using the Service, you agree to these Terms and to our [Privacy Policy](/legal/privacy), [Acceptable Use Policy](/legal/acceptable-use) and [Copyright Policy](/legal/copyright). If you don't agree, don't use the Service.",
                    },
                    {
                        type: "p",
                        text: "If you use the Service for an organization, you confirm you can bind it to these Terms, and \"you\" then includes that organization.",
                    },
                ],
            },
            {
                id: "eligibility",
                title: "2. Who can use Kiln",
                blocks: [
                    {
                        type: "list",
                        items: [
                            "You must be at least {minAge} years old, or older if that's the minimum age in your country.",
                            "If you're under the age of majority where you live, you need a parent or guardian's permission.",
                            "You can't use the Service if the law forbids it, or if we've previously banned you.",
                        ],
                    },
                ],
            },
            {
                id: "account",
                title: "3. Your account",
                blocks: [
                    {
                        type: "p",
                        text: "You log in with GitHub. You're responsible for everything done through your account, your API key, and any database passwords, secrets and invite links you create or hold.",
                    },
                    {
                        type: "list",
                        items: [
                            "Keep your credentials secret. If you think they've leaked, refresh your API key and tell us at {securityEmail}.",
                            "Give us accurate information, and keep your GitHub account secure.",
                            "Don't share your account. To let others use a database, use the sharing feature.",
                        ],
                    },
                ],
            },
            {
                id: "service",
                title: "4. The Service",
                blocks: [
                    {
                        type: "p",
                        text: "Kiln lets you host databases, serve files from a CDN, and run containers built from a public GitHub repo.",
                    },
                    {
                        type: "list",
                        items: [
                            "**Changing and limits.** We may change, limit or stop features at any time. Current limits are in the [limits guide](/docs/guides/limits) and may change.",
                            "**No uptime promise.** The Service is provided without a service level agreement. It can be slow, unavailable or lose data.",
                            "**Free for now.** If we introduce paid plans, we'll tell you in advance, and you won't be charged without agreeing to it.",
                        ],
                    },
                ],
            },
            {
                id: "content",
                title: "5. Your content",
                blocks: [
                    {
                        type: "p",
                        text: "**You own your content**: the data in your databases, files you upload, your app's code, configuration and secrets. We don't claim ownership of any of it.",
                    },
                    {
                        type: "p",
                        text: "You give us a limited, worldwide, non-exclusive license to store, copy, process, transmit, cache and display your content, only as needed to run and protect the Service for you. This license ends when you delete the content, subject to section 7.",
                    },
                    {
                        type: "list",
                        items: [
                            "**Files on the CDN are public.** Anyone with a link can view it, and links can be cached around the world.",
                            "**App addresses are public.** Anyone can visit your app's URL unless your app restricts it itself.",
                            "**You're responsible for your content** and for having the rights to it. We don't review it in advance.",
                        ],
                    },
                ],
            },
            {
                id: "sharing",
                title: "6. Sharing a database",
                blocks: [
                    {
                        type: "p",
                        text: "If you share a database, the people you invite can see its connection details and password and can read, change and delete its data, according to their role. You're responsible for who you share it with. Removing someone from a database ends their access through Kiln, but it does not change the database's password, so credentials they already saw continue to work until you create a new database.",
                    },
                ],
            },
            {
                id: "backups",
                title: "7. Backups and deletion",
                blocks: [
                    {
                        type: "note",
                        tone: "warn",
                        text: "**We do not back up your data.** Keep your own backups of anything you can't afford to lose.",
                    },
                    {
                        type: "list",
                        items: [
                            "Deleting a database, app or file removes it permanently, and we can't restore it.",
                            "Copies cached by our CDN provider can remain available for a limited time after a file is deleted.",
                            "When an account is closed, we delete its content within {terminationDays} days, unless we have to keep something for legal or security reasons.",
                        ],
                    },
                ],
            },
            {
                id: "our-access",
                title: "8. Our access to your content",
                blocks: [
                    {
                        type: "p",
                        text: "Administrators can view and manage accounts' databases, files and apps, including their credentials and data. We do this only when needed to provide support, keep the Service secure, investigate abuse, or follow the law. See the [Privacy Policy](/legal/privacy#admin-access).",
                    },
                ],
            },
            {
                id: "acceptable-use",
                title: "9. Acceptable use",
                blocks: [
                    {
                        type: "p",
                        text: "You must follow the [Acceptable Use Policy](/legal/acceptable-use). In short: nothing illegal, no malware or phishing, no attacks or spam, no cryptocurrency mining or open proxies, and no abusing the resources we give you.",
                    },
                ],
            },
            {
                id: "suspension",
                title: "10. Suspension and termination",
                blocks: [
                    {
                        type: "list",
                        items: [
                            "**You can stop at any time.** Delete your content, and contact {contactEmail} to close your account.",
                            "**We can suspend or end your access** if you break these Terms or the Acceptable Use Policy, if your use puts the Service or others at risk, or if the law requires it. We'll try to tell you first, but we may act immediately when we have to.",
                            "**What suspension does.** We may pause or stop your databases and apps, block your access, and remove content that breaks our rules.",
                            "**Appeals.** If you think we got it wrong, contact us on our [Discord](/discord) or at {contactEmail}.",
                            "Sections that by their nature should survive termination do, including 5 to 8 and 11 to 16.",
                        ],
                    },
                ],
            },
            {
                id: "third-parties",
                title: "11. Third-party services",
                blocks: [
                    {
                        type: "p",
                        text: "The Service works with others, such as GitHub (login and cloning your repo), Cloudflare (network and delivery), Discord (if you set up notifications), and container registries (if your app uses their images). Their own terms apply to your use of them, and we're not responsible for them.",
                    },
                ],
            },
            {
                id: "ip",
                title: "12. Our property",
                blocks: [
                    {
                        type: "p",
                        text: "The Service, its name and design belong to us or our licensors. Parts of Kiln may be open source under their own licenses, which apply to those parts. If you send us feedback or ideas, we can use them without owing you anything.",
                    },
                ],
            },
            {
                id: "disclaimers",
                title: "13. No warranties",
                blocks: [
                    {
                        type: "p",
                        text: "THE SERVICE IS PROVIDED AS IS AND AS AVAILABLE. TO THE FULLEST EXTENT THE LAW ALLOWS, WE DISCLAIM ALL WARRANTIES, EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, NON-INFRINGEMENT, AND ANY WARRANTY THAT THE SERVICE WILL BE UNINTERRUPTED, SECURE OR ERROR-FREE, OR THAT DATA WILL NOT BE LOST. Hosting is never perfectly secure, and you use the Service at your own risk.",
                    },
                ],
            },
            {
                id: "liability",
                title: "14. Limit on liability",
                blocks: [
                    {
                        type: "p",
                        text: "TO THE FULLEST EXTENT THE LAW ALLOWS, WE ARE NOT LIABLE FOR INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL OR PUNITIVE DAMAGES, OR FOR LOST PROFITS, REVENUE, DATA OR GOODWILL, ARISING FROM THE SERVICE OR THESE TERMS. OUR TOTAL LIABILITY FOR ANY CLAIM IS LIMITED TO THE GREATER OF THE AMOUNT YOU PAID US IN THE 12 MONTHS BEFORE THE CLAIM OR 100 US DOLLARS. Some places don't allow these limits, so they apply only as far as the law permits.",
                    },
                ],
            },
            {
                id: "indemnity",
                title: "15. Your responsibility to us",
                blocks: [
                    {
                        type: "p",
                        text: "You'll defend and compensate us against claims, losses and costs (including reasonable legal fees) that come from your content, your apps, your use of the Service, or your breaking these Terms or the law.",
                    },
                ],
            },
            {
                id: "law",
                title: "16. Governing law and disputes",
                blocks: [
                    {
                        type: "p",
                        text: "These Terms are governed by the laws of {governingLaw}, without regard to conflict-of-law rules. Before filing anything, please contact {contactEmail} so we can try to sort it out.",
                    },
                ],
            },
            {
                id: "changes",
                title: "17. Changes to these Terms",
                blocks: [
                    {
                        type: "p",
                        text: "We may update these Terms. For important changes, we'll give notice on the site or by email, ideally at least 14 days before they apply. If you keep using the Service after a change takes effect, you accept it.",
                    },
                ],
            },
            {
                id: "general",
                title: "18. General",
                blocks: [
                    {
                        type: "p",
                        text: "These Terms and the policies they mention are the whole agreement between us about the Service. If a part is unenforceable, the rest still applies. If we don't enforce something, that isn't giving it up. You can't transfer your rights under these Terms without our consent, but we can transfer ours, for example in a sale of the business.",
                    },
                    { type: "p", text: "Questions: {contactEmail}." },
                ],
            },
        ],
    },
    {
        slug: "privacy",
        title: "Privacy Policy",
        summary: "What we collect, why, who sees it, and your choices.",
        updated: "{updated}",
        sections: [
            {
                id: "who",
                title: "Who we are",
                blocks: [
                    {
                        type: "p",
                        text: "{company} runs {product}. This policy explains how we handle personal information when you use the Service. For privacy questions, contact {privacyEmail}.",
                    },
                ],
            },
            {
                id: "collect",
                title: "What we collect",
                blocks: [
                    {
                        type: "table",
                        head: ["Category", "What", "Why"],
                        rows: [
                            [
                                "Account",
                                "From GitHub when you log in: your GitHub numeric id, username, display name, primary verified email and avatar. We also keep your role (such as admin or banned).",
                                "To create and secure your account",
                            ],
                            [
                                "Login security",
                                "Each login, logout and failed login, with the time, IP address and browser (user agent).",
                                "To protect accounts and investigate abuse",
                            ],
                            [
                                "Request logs",
                                "IP address, request method and path, status and timing of requests to our servers.",
                                "To run, secure and debug the Service",
                            ],
                            [
                                "Your content",
                                "Data in your databases, CDN files and their names and types, app configuration, encrypted environment variables, build and runtime logs, Discord webhook URLs you add, and sharing details (who invited whom).",
                                "To provide the Service",
                            ],
                            [
                                "Communications",
                                "Messages you send us by email or on Discord, such as support requests and appeals.",
                                "To help you and keep records",
                            ],
                        ],
                    },
                    {
                        type: "p",
                        text: "We don't use advertising trackers or third-party analytics on the Service, and we don't sell your personal information.",
                    },
                ],
            },
            {
                id: "use",
                title: "How we use it",
                blocks: [
                    {
                        type: "list",
                        items: [
                            "To provide, maintain and improve the Service",
                            "To log you in, keep your account secure, and prevent fraud and abuse",
                            "To respond to you and give support",
                            "To follow the law and enforce our [Terms](/legal/terms)",
                        ],
                    },
                ],
            },
            {
                id: "cookies",
                title: "Cookies and local storage",
                blocks: [
                    { type: "p", text: "We only use what the Service needs to work. We don't use cookies for advertising or tracking." },
                    {
                        type: "table",
                        head: ["Name", "Type", "What it does"],
                        rows: [
                            ["`session`", "Cookie", "Keeps you logged in. Not readable by scripts, expires after 30 days."],
                            ["`oauth_state`", "Cookie", "Protects the GitHub login flow. Expires after 10 minutes."],
                            ["`kiln_user`", "Local storage", "Remembers your name, avatar and role so pages load faster."],
                            ["`kiln_studio:...`", "Local storage", "Saves the SQL editor tabs you're working on, per database."],
                            ["`kiln_return`", "Session storage", "Takes you back to an invite link after logging in."],
                        ],
                    },
                ],
            },
            {
                id: "sharing",
                title: "Who we share it with",
                blocks: [
                    {
                        type: "p",
                        text: "We share information only as described here, and with providers who process it for us:",
                    },
                    {
                        type: "list",
                        items: [
                            "**GitHub**: login, and cloning public repos you link.",
                            "**Cloudflare**: DNS, TLS, caching, tunnels and DDoS protection, so web traffic to Kiln passes through it.",
                            "**Our hosting provider**: the servers where Kiln runs.",
                            "**Discord**: only if you set a webhook, it receives the activity messages you chose to send there.",
                            "**People you share with**: other users on a database you share can see its contents and credentials.",
                            "**Authorities and others**: when the law requires it, to protect people or the Service, or in a sale or merger of the business.",
                        ],
                    },
                ],
            },
            {
                id: "admin-access",
                title: "Administrator access",
                blocks: [
                    {
                        type: "p",
                        text: "Our administrators can view and manage every account's databases (including credentials and data), CDN files and apps. We use this only for support, security, abuse handling and legal reasons, and administrator actions are logged. Don't store anything on Kiln that you're not comfortable with us being able to access in those cases.",
                    },
                ],
            },
            {
                id: "public",
                title: "What is public",
                blocks: [
                    {
                        type: "list",
                        items: [
                            "Files on the CDN are available to anyone with the link.",
                            "Your apps are available at their public addresses.",
                            "Repos you link must already be public on GitHub.",
                        ],
                    },
                ],
            },
            {
                id: "retention",
                title: "How long we keep it",
                blocks: [
                    {
                        type: "list",
                        items: [
                            "**Account information** while your account exists, and for up to {deletionDays} days after it's deleted.",
                            "**Login and request logs** for up to {logRetentionDays} days.",
                            "**Your content** until you delete it, or until the account is closed. We don't keep backups, so deleted content is gone, apart from copies briefly cached by our CDN provider.",
                            "We may keep some information longer when the law requires it, or to deal with abuse and disputes.",
                        ],
                    },
                ],
            },
            {
                id: "security",
                title: "Security",
                blocks: [
                    {
                        type: "p",
                        text: "We protect information with the measures described on our [Security page](/legal/security). No system is completely secure, so we can't promise absolute security.",
                    },
                ],
            },
            {
                id: "rights",
                title: "Your rights and choices",
                blocks: [
                    {
                        type: "p",
                        text: "You can access, correct, export and delete your information, object to or restrict how we use it, and withdraw consent where we rely on it. Many things you can do yourself in the dashboard, such as deleting databases, apps and files. For anything else, email {privacyEmail}. We may need to confirm it's you, and we aim to answer within {deletionDays} days.",
                    },
                    {
                        type: "list",
                        items: [
                            "**Europe and the UK.** We process your data to run the Service under our contract with you, for our legitimate interests in security and improving it, to meet legal obligations, and with your consent where needed. You can complain to your local data protection authority.",
                            "**California.** We don't sell or share personal information for advertising. You can ask what we hold, ask us to delete it, and you won't be treated differently for doing so.",
                        ],
                    },
                ],
            },
            {
                id: "transfers",
                title: "Where data is processed",
                blocks: [
                    {
                        type: "p",
                        text: "Our servers are in {dataLocation}. If you're elsewhere, your information is transferred there, and our providers may process it in other countries. Where required, we use legal safeguards for those transfers.",
                    },
                ],
            },
            {
                id: "children",
                title: "Children",
                blocks: [
                    {
                        type: "p",
                        text: "Kiln isn't for children under {minAge}, and we don't knowingly collect their information. If we learn we have, we'll delete it.",
                    },
                ],
            },
            {
                id: "changes",
                title: "Changes and contact",
                blocks: [
                    {
                        type: "p",
                        text: "We'll post changes to this policy here, and tell you about important ones. Questions: {privacyEmail},.",
                    },
                ],
            },
        ],
    },
    {
        slug: "acceptable-use",
        title: "Acceptable Use Policy",
        summary: "What you can and can't do with Kiln.",
        updated: "{updated}",
        sections: [
            {
                id: "overview",
                title: "Overview",
                blocks: [
                    {
                        type: "p",
                        text: "Kiln runs other people's databases, files and code on shared infrastructure, so we need everyone to play fair. This policy is part of our [Terms](/legal/terms). It covers everything you store, serve or run on Kiln.",
                    },
                ],
            },
            {
                id: "content",
                title: "Content you must not host",
                blocks: [
                    {
                        type: "list",
                        items: [
                            "Anything illegal where you live or where we operate",
                            "**Child sexual abuse material.** We have zero tolerance, we remove it, and we report it to the authorities.",
                            "Malware, ransomware, exploit kits, and phishing or scam pages",
                            "Content that infringes someone's copyright or other rights, see the [Copyright Policy](/legal/copyright)",
                            "Harassment, threats, doxxing, or content that exploits or endangers people",
                            "Other people's personal data that you have no right to hold, including stolen data and leaked databases",
                        ],
                    },
                ],
            },
            {
                id: "activity",
                title: "Activity you must not carry out",
                blocks: [
                    {
                        type: "list",
                        items: [
                            "Attacking, scanning or probing systems you don't own or have permission to test",
                            "Denial-of-service attacks, spam, or sending unwanted bulk messages",
                            "Credential stuffing, scraping that breaks a site's rules, or fraud",
                            "Trying to get around limits, bans or suspensions, or to access other users' data",
                            "Using Kiln to hide the source of abuse aimed at others",
                        ],
                    },
                ],
            },
            {
                id: "resources",
                title: "Resource use and apps",
                blocks: [
                    {
                        type: "list",
                        items: [
                            "**No cryptocurrency mining.**",
                            "**No open proxies, VPN or relay services** that others can use anonymously.",
                            "Don't run workloads built to use all the CPU, memory, disk or network you can get.",
                            "Don't store files on the CDN just to use it as free bulk storage, or to hotlink content at a scale that harms the Service.",
                        ],
                    },
                ],
            },
            {
                id: "data",
                title: "Data you shouldn't store",
                blocks: [
                    {
                        type: "note",
                        tone: "warn",
                        text: "Don't store regulated or highly sensitive data on Kiln, such as payment card numbers or health records, unless you've agreed that with us in writing. Kiln isn't set up for those rules, and we don't back up your data.",
                    },
                ],
            },
            {
                id: "reporting",
                title: "Reporting abuse",
                blocks: [
                    {
                        type: "p",
                        text: "To report something hosted on Kiln, email {abuseEmail} with the link or app address and what's wrong. To report a security hole in Kiln itself, see the [Security page](/legal/security) instead. For copyright, use the [Copyright Policy](/legal/copyright).",
                    },
                ],
            },
            {
                id: "enforcement",
                title: "What happens if you break the rules",
                blocks: [
                    {
                        type: "p",
                        text: "Depending on how serious it is, we may remove content, pause or stop your databases and apps, suspend or ban your account, and report illegal activity to the authorities. We may act without warning when someone's safety or the Service is at risk. You can appeal on our [Discord](/discord) or at {contactEmail}.",
                    },
                ],
            },
        ],
    },
    {
        slug: "copyright",
        title: "Copyright Policy",
        summary: "How to report infringing content, and how to respond to a report.",
        updated: "{updated}",
        sections: [
            {
                id: "approach",
                title: "Our approach",
                blocks: [
                    {
                        type: "p",
                        text: "We respect intellectual property and expect our users to as well. When we get a valid notice that content on Kiln infringes copyright, we remove or disable access to it, following the US Digital Millennium Copyright Act (DMCA). Because most hosted content is addressed by a link (a CDN link or an app address), please include the exact links.",
                    },
                ],
            },
            {
                id: "notice",
                title: "Reporting infringement",
                blocks: [
                    { type: "p", text: "Send a written notice to our designated agent (below) that includes all of:" },
                    {
                        type: "list",
                        items: [
                            "Your physical or electronic signature, as the rights owner or someone authorized to act for them",
                            "A description of the copyrighted work you say is infringed",
                            "The exact links to the material on Kiln, so we can find it",
                            "Your name, address, phone number and email",
                            "A statement that you believe in good faith the use isn't authorized by the owner, its agent or the law",
                            "A statement, under penalty of perjury, that the information in your notice is accurate and that you're authorized to act for the owner",
                        ],
                    },
                    {
                        type: "note",
                        tone: "warn",
                        text: "Knowingly sending a false notice can make you liable for damages. If you're not sure something infringes, consider speaking to a lawyer first.",
                    },
                ],
            },
            {
                id: "agent",
                title: "Designated agent",
                blocks: [
                    {
                        type: "table",
                        head: ["", ""],
                        rows: [
                            ["Name", "{company}, Copyright Agent"],
                            ["Email", "{dmcaEmail}"]
                        ],
                    },
                ],
            },
            {
                id: "counter",
                title: "If your content was removed",
                blocks: [
                    {
                        type: "p",
                        text: "If you think we removed your content by mistake, or you have the right to use it, you can send a counter-notice to the agent above with:",
                    },
                    {
                        type: "list",
                        items: [
                            "Your physical or electronic signature",
                            "What was removed and where it was before",
                            "A statement, under penalty of perjury, that you believe in good faith it was removed by mistake or misidentification",
                            "Your name, address and phone number, and a statement that you consent to the jurisdiction of the federal court for your address (or, outside the US), and that you'll accept service from the person who sent the original notice",
                        ],
                    },
                    {
                        type: "p",
                        text: "We'll pass your counter-notice on to the person who complained. Unless they tell us within 10 business days that they've filed a court action, we may restore the content after 10 to 14 business days.",
                    },
                ],
            },
            {
                id: "repeat",
                title: "Repeat infringers",
                blocks: [
                    {
                        type: "p",
                        text: "We end the accounts of users who repeatedly infringe copyright, in appropriate circumstances.",
                    },
                ],
            },
        ],
    },
    {
        slug: "security",
        title: "Security",
        summary: "How we protect Kiln, what we ask of you, and how to report a vulnerability.",
        updated: "{updated}",
        sections: [
            {
                id: "approach",
                title: "Our approach",
                blocks: [
                    {
                        type: "p",
                        text: "Security is a shared job. This page says what we do, what we need you to do, and how to tell us when something's wrong. It describes how Kiln works today and will change as it does.",
                    },
                ],
            },
            {
                id: "measures",
                title: "What we do",
                blocks: [
                    {
                        type: "list",
                        items: [
                            "**Login.** You sign in with GitHub, so we never handle your password. Session cookies are HttpOnly, secure in production, and expire after 30 days. Requests that change data are checked against the site's origin.",
                            "**Tokens at rest.** Session tokens and API keys are stored only as hashes, and API keys are shown once. An API key can't be used to create or refresh keys.",
                            "**Secrets.** App environment variables are encrypted before they're stored.",
                            "**Databases.** Each runs in its own container with its own storage, a random password, and memory and CPU limits.",
                            "**Apps.** Each runs sandboxed with a read-only filesystem, dropped privileges, process and resource limits, and its own isolated network.",
                            "**CDN.** Only allowed file types are accepted, file contents are checked against their type, and files are served with the right content type, `nosniff`, and a sandboxing policy for non-images.",
                            "**Transport.** Traffic to Kiln goes over HTTPS through Cloudflare.",
                            "**Admin access** is limited to staff, and admin actions are logged.",
                            "**Abuse response.** We can pause or stop databases and apps and ban accounts quickly when needed.",
                        ],
                    },
                ],
            },
            {
                id: "your-part",
                title: "What we ask of you",
                blocks: [
                    {
                        type: "list",
                        items: [
                            "Keep your API key, database passwords and secrets private, and refresh them if they might have leaked.",
                            "Share databases only with people you trust, since members can see the password.",
                            "Keep your own backups. We don't make any.",
                            "Keep your apps' own code and dependencies up to date. We secure the platform, not what you run on it.",
                        ],
                    },
                ],
            },
            {
                id: "report",
                title: "Reporting a vulnerability",
                blocks: [
                    {
                        type: "p",
                        text: "If you find a security problem in Kiln, please email {securityEmail}. Include what you found, the steps to reproduce it, and what you think the impact is. Please give us a reasonable time to fix it before telling anyone else.",
                    },
                    {
                        type: "p",
                        text: "We'll acknowledge your report, keep you updated, and tell you when it's fixed. Reports about content or activity hosted on Kiln (rather than a hole in Kiln itself) go to {abuseEmail}.",
                    },
                ],
            },
            {
                id: "safe-harbor",
                title: "Good-faith testing",
                blocks: [
                    {
                        type: "p",
                        text: "If you follow these rules, we won't take action against you for finding and reporting a vulnerability in good faith:",
                    },
                    {
                        type: "list",
                        items: [
                            "Only test your own account and your own resources.",
                            "Don't access, change or delete other people's data. Stop as soon as you've shown the problem, and tell us.",
                            "No denial-of-service, spam, social engineering, or physical attacks.",
                            "Don't leave your own testing behind, such as backdoors.",
                        ],
                    },
                    { type: "p", text: "This isn't a legal waiver of anyone else's rights, such as our providers or other users." },
                ],
            },
            {
                id: "out-of-scope",
                title: "Out of scope",
                blocks: [
                    {
                        type: "list",
                        items: [
                            "Volumetric attacks and anything that needs many requests to prove",
                            "Missing headers or settings with no demonstrated impact",
                            "Problems in other people's apps or databases hosted on Kiln",
                            "Issues in third-party services we use, such as GitHub, Cloudflare or Discord",
                            "Reports from automated scanners with no proof of impact",
                        ],
                    },
                    {
                        type: "p",
                        text: "We don't run a paid bounty program at the moment, but we're glad to credit you if you'd like.",
                    },
                ],
            },
            {
                id: "incidents",
                title: "If something goes wrong",
                blocks: [
                    {
                        type: "p",
                        text: "If we learn of a security incident that affects your data, we'll investigate, fix it, and tell the people affected without undue delay, and tell the authorities where the law requires it.",
                    },
                ],
            },
        ],
    },
];

const fill = <T,>(value: T): T => {
    if (typeof value === "string") {
        return value.replace(/\{(\w+)\}/g, (match, key: string) => {
            const v = (legal as Record<string, string>)[key];
            return v ?? match;
        }) as T;
    }
    if (Array.isArray(value)) return value.map(fill) as T;
    if (value && typeof value === "object") {
        return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v)])) as T;
    }
    return value;
};

export const policies: Policy[] = fill(raw);