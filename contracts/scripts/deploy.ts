import { ethers } from "hardhat";

async function main() {
    console.log("Deploying Attendance contract...");

    const Attendance = await ethers.getContractFactory("Attendance");
    const attendance = await Attendance.deploy();

    await attendance.waitForDeployment();

    const address = await attendance.getAddress();
    console.log(`Attendance contract deployed to: ${address}`);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
