const {
Client,
GatewayIntentBits,
EmbedBuilder,
ActionRowBuilder,
ButtonBuilder,
ButtonStyle,
ModalBuilder,
TextInputBuilder,
TextInputStyle,
StringSelectMenuBuilder
} = require("discord.js");

const config = require("./config.json");

const client = new Client({
intents:[GatewayIntentBits.Guilds]
});

let dnrs = [];
let trainings = {};
let dashboardMessage = null;

const TSUNAMI_HOURS = [3,11,19];

function getNextTsunami(){

const now = new Date();

for(const h of TSUNAMI_HOURS){
const t = new Date(now);
t.setUTCHours(h,0,0,0);
if(t > now) return t;
}

const t = new Date(now);
t.setUTCDate(now.getUTCDate()+1);
t.setUTCHours(3,0,0,0);

return t;

}

function todayKey(){
return new Date().toISOString().slice(0,10);
}

async function updateDashboard(){

if(!dashboardMessage) return;

const activeDnrs = dnrs.filter(x=>!x.expired);

const embed = new EmbedBuilder()
.setColor("#ff3b3b")
.setTitle("🚑 LVFR EMS DASHBOARD")
.setDescription(
`🚑 Active DNRs: ${activeDnrs.length}
🌊 Next Tsunami: <t:${Math.floor(getNextTsunami().getTime()/1000)}:R>`
);

const todayTrainings = Object.values(trainings).filter(t=>t.date === todayKey() && !t.completed);

if(todayTrainings.length){

embed.addFields({
name:"📚 Trainings Today",
value: todayTrainings.map(t=>{
return `🕒 ${t.time} — ${t.title} (${t.server})
⏳ <t:${t.startUnix}:R>`;
}).join("\n\n")
});

}

await dashboardMessage.edit({embeds:[embed]});

}

setInterval(async()=>{

const now = Date.now();

dnrs.forEach(d=>{
if(!d.expired && d.expiresAt && now > d.expiresAt){
d.expired = true;
}
});

await updateDashboard();

},60000);

client.on("interactionCreate", async i=>{

try{

if(i.isChatInputCommand()){

if(i.commandName === "dashboard"){

await i.deferReply({flags:64});

const row = new ActionRowBuilder().addComponents(

new ButtonBuilder()
.setCustomId("view_dnrs")
.setLabel("👁 View Current DNRs")
.setStyle(ButtonStyle.Secondary),

new ButtonBuilder()
.setCustomId("view_trainings")
.setLabel("📚 View Trainings")
.setStyle(ButtonStyle.Primary)

);

dashboardMessage = await i.channel.send({
embeds:[new EmbedBuilder().setTitle("🚑 LVFR EMS DASHBOARD").setDescription("Loading...")],
components:[row]
});

await updateDashboard();

return i.editReply({content:"Dashboard created"});

}

if(i.commandName === "training-form"){

const modal = new ModalBuilder()
.setCustomId("training_modal")
.setTitle("Create Training");

modal.addComponents(

new ActionRowBuilder().addComponents(
new TextInputBuilder()
.setCustomId("title")
.setLabel("Title")
.setStyle(TextInputStyle.Short)
.setRequired(true)
),

new ActionRowBuilder().addComponents(
new TextInputBuilder()
.setCustomId("server")
.setLabel("Server (S1/S2/S3)")
.setStyle(TextInputStyle.Short)
.setRequired(true)
),

new ActionRowBuilder().addComponents(
new TextInputBuilder()
.setCustomId("date")
.setLabel("Date (YYYY-MM-DD)")
.setStyle(TextInputStyle.Short)
.setRequired(true)
),

new ActionRowBuilder().addComponents(
new TextInputBuilder()
.setCustomId("time")
.setLabel("Time (HH:MM)")
.setStyle(TextInputStyle.Short)
.setRequired(true)
),

new ActionRowBuilder().addComponents(
new TextInputBuilder()
.setCustomId("host")
.setLabel("Host")
.setStyle(TextInputStyle.Short)
.setRequired(true)
)

);

return i.showModal(modal);

}

}

if(i.isModalSubmit()){

if(i.customId === "training_modal"){

const id = Date.now().toString();

const date = i.fields.getTextInputValue("date");
const time = i.fields.getTextInputValue("time");

const startUnix = Math.floor(new Date(`${date}T${time}:00Z`).getTime()/1000);

trainings[id] = {
id,
title:i.fields.getTextInputValue("title"),
server:i.fields.getTextInputValue("server"),
date,
time,
host:i.fields.getTextInputValue("host"),
createdBy:i.user.id,
attending:[],
completed:false,
startUnix
};

const row = new ActionRowBuilder().addComponents(

new ButtonBuilder()
.setCustomId(`attend_${id}`)
.setLabel("✅ Attend (0)")
.setStyle(ButtonStyle.Success),

new ButtonBuilder()
.setCustomId(`complete_training_${id}`)
.setLabel("🏁 Complete")
.setStyle(ButtonStyle.Danger)

);

await i.channel.send({
content:`<@&${config.trainingRole}>`,
embeds:[
new EmbedBuilder()
.setColor("#2b7cff")
.setTitle(`📚 ${trainings[id].title}`)
.setDescription(
`🖥️ ${trainings[id].server}
📅 ${date}
🕒 ${time}
👤 Host: ${trainings[id].host}

⏳ Starts <t:${startUnix}:R>`
)
.addFields({name:"✅ Attending",value:"No one yet"})
],
components:[row]
});

await updateDashboard();

return i.reply({content:"Training created",flags:64});

}

}

if(i.isButton()){

if(i.customId.startsWith("attend_")){

await i.deferUpdate();

const id = i.customId.split("_")[1];
const t = trainings[id];

if(!t.attending.includes(i.user.id))
t.attending.push(i.user.id);

await updateDashboard();

}

if(i.customId.startsWith("complete_training_")){

if(!i.member.roles.cache.has(config.staffRole))
return i.reply({content:"Staff only",flags:64});

const id = i.customId.split("_")[2];
trainings[id].completed = true;

await updateDashboard();

return i.reply({content:"Training completed",flags:64});

}

if(i.customId === "view_dnrs"){

await i.deferReply({flags:64});

const active = dnrs.filter(x=>!x.expired);

if(!active.length)
return i.editReply({content:"No active DNRs"});

return i.editReply({
content: active.map(d=>{
return `${d.type.toUpperCase()} (${d.server})
Created by <@${d.createdBy}>
Expires <t:${Math.floor(d.expiresAt/1000)}:R>`;
}).join("\n\n")
});

}

if(i.customId === "view_trainings"){

await i.deferReply({flags:64});

const list = Object.values(trainings).filter(t=>!t.completed);

if(!list.length)
return i.editReply({content:"No trainings"});

return i.editReply({
content: list.map(t=>`${t.title} (${t.server})`).join("\n")
});

}

}

}catch(err){

console.log(err);

if(i.isRepliable()){
if(i.deferred) await i.editReply({content:"Error"}).catch(()=>{});
else if(!i.replied) await i.reply({content:"Error",flags:64}).catch(()=>{});
}

}

});

client.login(config.token);