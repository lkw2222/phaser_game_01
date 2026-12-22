export const VEHICLES = [
    {
        id: "patton", name: "MBT",
        loadout: { hp: 150, speed: 100, main: "cannon", sub: "machinegun" }
    },
    {
        id: "bradley", name: "궤도형IFV",
        loadout: { hp: 110, speed: 120, main: "m242", sub: "tow", disabledSkills: ["subPierce"] }
    },
    {
        id: "stryker", name: "차륜형 장갑차",
        loadout: {
            hp: 90, speed: 150, wheeled: true, main: "canister", sub: "sabot",
            disabledSkills: ["splashRadius"]
        }
    }
];
