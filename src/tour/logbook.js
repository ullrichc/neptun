// Translate the journal chrome while the tour is active. Notes and backup
// files keep their original, interoperable data and language-independent ids.
import {EXTRAS,currentStop,savedStop} from '../tour.js';
const translations={
  "on":["sì","oui"],
  "off":["no","non"],
  "With the planet":["Con il pianeta","Avec la planète"],
  "With the moon":["Con la luna","Avec la lune"],
  "Water layers":["Strati d’acqua","Couches d’eau"],
  "Gas envelope":["Involucro gassoso","Enveloppe gazeuse"],
  "Rocky core":["Nucleo roccioso","Noyau rocheux"],
  "Mixed interior":["Interno misto","Intérieur mélangé"],
  "Rock-rich":["Ricco di rocce","Riche en roches"],
  "Water-rich":["Ricco d’acqua","Riche en eau"],
  "hot":["caldo","chaud"],
  "Dark vortex":["Vortice scuro","Tourbillon sombre"],
  "Cloud bands":["Fasce di nubi","Bandes nuageuses"],
  "Water-rich mantle":["Mantello ricco d’acqua","Manteau riche en eau"],
  "Rock-rich mantle":["Mantello ricco di rocce","Manteau riche en roches"],
  "C–N–H layer":["Strato di C–N–H","Couche de C–N–H"],
  "Stable stratification":["Stratificazione stabile","Stratification stable"],
  "Iron-rich interior":["Interno ricco di ferro","Intérieur riche en fer"],
  "Triton":["Tritone","Triton"],
  "Triton's orbit":["Orbita di Tritone","Orbite de Triton"],
  "Neptune":["Nettuno","Neptune"],
  "Sun":["Sole","Soleil"],
  "Uranus":["Urano","Uranus"],
  "Mercury":["Mercurio","Mercure"],
  "Venus":["Venere","Vénus"],
  "Mars":["Marte","Mars"],
  "Jupiter":["Giove","Jupiter"],
  "Saturn":["Saturno","Saturne"],
  "Convective mixture":["Miscela convettiva","Mélange convectif"],
  "mixed":["misto","mélangé"],
  "dense core":["nucleo denso","noyau dense"],
  "en-GB":["it-IT","fr-FR"],
  "Your browser could not save this note permanently. Back it up to a file now.":["Il browser non ha potuto salvare la nota in modo permanente. Salva subito una copia su file.","Le navigateur n’a pas pu conserver cette note. Enregistrez immédiatement une copie dans un fichier."],
  "In this browser for this file only":["Solo in questo browser per questo file","Dans ce navigateur, pour ce fichier uniquement"],
  "In this browser for this site only":["Solo in questo browser per questo sito","Dans ce navigateur, pour ce site uniquement"],
  "Back up":["Esporta","Sauvegarder"],
  "Import":["Importa","Importer"],
  "View details":["Dettagli della vista","Détails de la vue"],
  "Draft · ":["Bozza · ","Brouillon · "],
  "Archive · ":["Archivio · ","Archives · "],
  "No matching entries.":["Nessuna nota trovata.","Aucune note correspondante."],
  "Your logbook is empty. Write down what you notice.":["Il diario è vuoto. Annota le tue osservazioni.","Le journal est vide. Consignez vos observations."],
  "Edit note":["Modifica la nota","Modifier la note"],
  "Your observation":["La tua osservazione","Votre observation"],
  "What do you notice?":["Che cosa osservi?","Que remarquez-vous ?"],
  "Save":["Salva","Enregistrer"],
  "Discard":["Scarta","Abandonner"],
  "← All entries":["Tutte le note","Toutes les notes"],
  "Continue writing":["Continua a scrivere","Continuer la rédaction"],
  "Edit":["Modifica","Modifier"],
  "Delete":["Elimina","Supprimer"],
  "New note":["Nuova nota","Nouvelle note"],
  "Logbook":["Diario di bordo","Journal de bord"],
  "Close logbook":["Chiudi il diario","Fermer le journal"],
  "In the logbook":["Nel diario","Dans le journal"],
  "Note":["Nota","Note"],
  "Entries":["Note salvate","Notes"],
  "Search logbook":["Cerca nel diario","Rechercher dans le journal"],
  "Search entries …":["Cerca nelle note…","Rechercher une note…"],
  "Draft saved.":["Bozza salvata.","Brouillon enregistré."],
  "Delete entry?":["Eliminare la nota?","Supprimer cette note ?"],
  "Discard draft?":["Scartare la bozza?","Abandonner ce brouillon ?"],
  "Cancel":["Annulla","Annuler"],
  "Note saved.":["Nota salvata.","Note enregistrée."],
  "This view is no longer available.":["Questa vista non è più disponibile.","Cette vue n’est plus disponible."],
  "Could not delete the entry.":["Non è stato possibile eliminare la nota.","Impossible de supprimer la note."],
  "There are no entries yet.":["Il diario è ancora vuoto.","Le journal est encore vide."],
  "The backup includes all notes, drafts and view details.":["La copia include tutte le note, le bozze e i dettagli della vista.","La sauvegarde contient toutes les notes, les brouillons et les détails des vues."],
  "This file is not a valid logbook backup.":["Il file non è una copia valida del diario.","Le fichier n’est pas une sauvegarde valide du journal."],
  "This view is missing here. Import the backup in this logbook.":["Vista non disponibile qui. Importa una copia del diario.","Cette vue est introuvable. Importez la sauvegarde dans ce journal."],
  "One entry added.":["Aggiunta una nota.","Une note ajoutée."],
  "Reopen view":["Riapri la vista","Rouvrir la vue"],
  "Open comparison":["Apri il confronto","Ouvrir la comparaison"],
  "Open in library":["Apri nella biblioteca","Ouvrir dans la bibliothèque"],
  "Uranus and Neptune":["Urano e Nettuno","Uranus et Neptune"],
  "Tour language":["Lingua della visita","Langue de la visite"],
  "In depth":["Approfondimento","Pour aller plus loin"],
  "Tour stop":["Tappa","Étape"],
  "Conclusion":["Conclusione","Conclusion"],
  "Moon":["Luna","Lune"],
  "Body":["Corpo celeste","Astre"],
  "Distance":["Distanza","Distance"],
  "Distance to centre":["Distanza dal centro","Distance au centre"],
  "Image":["Immagine","Image"],
  "Image date":["Data dell’immagine","Date de la prise de vue"],
  "Display":["Visualizzazione","Affichage"],
  "False colour":["Falsi colori","Fausses couleurs"],
  "Enhanced contrast":["Contrasto accentuato","Contraste accentué"],
  "Selected moon":["Luna selezionata","Lune sélectionnée"],
  "Diameter":["Diametro","Diamètre"],
  "Ring":["Anello","Anneau"],
  "Map tilt":["Inclinazione della mappa","Inclinaison de la carte"],
  "Ecliptic":["Eclittica","Écliptique"],
  "Earth":["Terra","Terre"],
  "Atmosphere model":["Modello atmosferico","Modèle atmosphérique"],
  "Vortex centre":["Centro del vortice","Centre du tourbillon"],
  "Great Dark Spot":["Grande Macchia Scura","Grande Tache sombre"],
  "View":["Vista","Vue"],
  "Overview":["Panoramica","Vue d’ensemble"],
  "Close-up":["Primo piano","Gros plan"],
  "Cutaway":["Sezione","Coupe"],
  "Hypothesis":["Ipotesi","Hypothèse"],
  "Depth":["Profondità","Profondeur"],
  "Inside the layer":["Dentro lo strato","Dans la couche"],
  "Model density":["Densità nel modello","Densité du modèle"],
  "Model temperature":["Temperatura nel modello","Température du modèle"],
  "Model pressure":["Pressione nel modello","Pression du modèle"],
  "Model wind":["Vento nel modello","Vent du modèle"],
  "Model time":["Tempo del modello","Heure du modèle"],
  "Playback":["Velocità del tempo","Vitesse de lecture"],
  "Paused":["In pausa","En pause"],
  "Colour":["Colore","Couleur"],
  "Contrast":["Contrasto","Contraste"],
  "Natural":["Naturale","Naturel"],
  "Extra light":["Luce supplementare","Éclairage d’appoint"],
  "View direction in space (longitude · latitude)":["Direzione di vista (longitudine · latitudine)","Direction du regard (longitude · latitude)"],
  "Reference frame":["Sistema di riferimento","Référentiel"],
  "In space":["Nello spazio","Dans l’espace"],
  "Drifting":["Con il vento","Avec le vent"],
  "With Neptune":["Con Nettuno","Avec Neptune"],
  "Altitude above 1 bar":["Quota sopra 1 bar","Altitude au-dessus du niveau de 1 bar"],
  "Latitude and longitude":["Latitudine e longitudine","Latitude et longitude"],
  "Location of readings":["Posizione dei dati","Lieu des mesures"],
  "At the selected location at 1 bar":["Nel punto selezionato a 1 bar","Au point choisi à 1 bar"],
  "Carried by wind":["Trasporto con il vento","Dérive avec le vent"],
  "Reference":["Riferimento","Référence"],
  "Reference plane":["Piano di riferimento","Plan de référence"],
  "Outline dimensions":["Dimensioni del profilo","Dimensions du contour"],
  "View width":["Larghezza del campo","Largeur du champ"],
  "Neptune’s equator":["Equatore di Nettuno","Équateur de Neptune"],
  "On":["Sì","Oui"],
  "Off":["No","Non"],
  "Planet":["Pianeta","Planète"],
  "Tour":["Visita guidata","Visite guidée"],
  "Orbits":["Orbite","Orbites"],
  "Sky":["Cielo","Ciel"],
  "All orbits":["Tutte le orbite","Toutes les orbites"],
  "Wind bands":["Fasce di venti","Bandes de vents"],
  "Vortex":["Vortice","Tourbillon"],
};
// The backup stores DE/EN pairs. Format measurements again at display time.
// Leave dates, catalogue numbers, model identifiers and the note itself intact.
const west={W:'O',SW:'SO',NW:'NO'};
function reading(lang,s){
  if(/^\d{1,2} [A-Z][a-z]+ \d{4},? \d\d:\d\d:\d\d TDB$/.test(s)){
    const d=new Date(s.replace(/ TDB$/,' UTC'));
    if(Number.isFinite(d.getTime()))return d.toLocaleString(lang,{timeZone:'UTC',
      year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'})+' TDB';
  }
  return s.replace(/(\d[\d,]*(?:\.\d+)?)(?= ?(?:km|bar|mbar|K\b|°|GPa|g\/cm|×|m\b))/g,(_,v)=>{
    const digits=(v.split('.')[1]||'').length;
    const value=Number(v.replaceAll(',',''));
    if(!Number.isFinite(value)||digits>8)return v;
    return value.toLocaleString(lang,{minimumFractionDigits:digits,maximumFractionDigits:digits});
  }).replace(/(° |km\/h )(W|NW|SW)$/,(_,unit,dir)=>unit+west[dir]);
}
export function journalText(lang,en){
  if(typeof en!=='string'||lang!=='it'&&lang!=='fr')return en;
  const cell=lang==='fr'?1:0;
  if(Object.hasOwn(translations,en))return translations[en][cell];
  if(/^\d+ entries added\./.test(en))return parseInt(en,10)+
    [' nuove note. Le note esistenti restano invariate.',' notes ajoutées. Les notes existantes restent inchangées.'][cell];
  for(const step of Object.values(EXTRAS))if(en===step.en[0])return step[lang][0];
  return en.split(' · ').map(part=>Object.hasOwn(translations,part)?translations[part][cell]:reading(lang,part)).join(' · ');
}
export function localTitle(context,lang){
  if(!['it','fr'].includes(lang)||context.world!=='neptune'||context.area!=='atlas')return null;
  const s=context.state,stop=s?savedStop(s):null;
  if(stop===null)return null;
  return journalText(lang,'Tour')+' · '+currentStop({stop,extra:s.stopKey})[lang][0];
}
