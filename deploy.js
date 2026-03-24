const { REST, Routes, SlashCommandBuilder } = require("discord.js")
const config = require("./config.json")

const commands = [

new SlashCommandBuilder()
.setName("dashboard")
.setDescription("Create EMS dashboard"),

new SlashCommandBuilder()
.setName("training-form")
.setDescription("Create training announcement"),

new SlashCommandBuilder()
.setName("dnr-form")
.setDescription("Create a DNR"),

new SlashCommandBuilder()
.setName("flightlog")
.setDescription("Create flight log")

].map(c => c.toJSON())

const rest = new REST({ version: "10" }).setToken(config.token)

async function deploy(){

console.log("🚀 Deploying LVFR commands...")

await rest.put(
Routes.applicationGuildCommands(config.clientId, config.guildId),
{ body: commands }
)

console.log("✅ LVFR Commands deployed")

}

deploy()