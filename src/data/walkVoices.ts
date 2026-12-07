import { Language } from '../i18n/translations';

type Text = Record<Language, string>;

/** A conversation with a hero: they greet the visitor, who then asks them questions from a short list. */
export interface WalkVoice {
  /** What the hero says first, in their own voice. */
  greeting: Text;
  /** Questions the visitor can ask, each with the hero's answer (first person, nothing beyond the known facts). */
  asks: { q: Text; a: Text }[];
}

/**
 * Heroes who talk in the walk's "in their own words" mode, by episode number. A hero without an
 * entry keeps their usual text in that mode.
 */
export const WALK_VOICES: Record<number, WalkVoice> = {
  // Thomas Andrews
  1: {
    greeting: {
      en: "Welcome aboard. I'm Thomas Andrews — my team designed this ship, and I'm on her maiden voyage to see for myself how she performs at sea. What would you like to know?",
      ru: 'Добро пожаловать на борт. Я Томас Эндрюс — моя команда спроектировала этот корабль, а я в его первом рейсе, чтобы своими глазами увидеть, как он ведёт себя в море. О чём вы хотите узнать?',
      fr: "Bienvenue à bord. Je suis Thomas Andrews — mon équipe a conçu ce navire, et je suis du voyage inaugural pour voir de mes propres yeux comment il se comporte en mer. Que voulez-vous savoir ?",
      es: 'Bienvenido a bordo. Soy Thomas Andrews: mi equipo diseñó este barco y estoy en su viaje inaugural para ver con mis propios ojos cómo se comporta en el mar. ¿Qué le gustaría saber?',
      de: 'Willkommen an Bord. Ich bin Thomas Andrews — mein Team hat dieses Schiff entworfen, und ich bin auf seiner Jungfernfahrt dabei, um mit eigenen Augen zu sehen, wie es sich auf See verhält. Was möchten Sie wissen?',
      it: 'Benvenuto a bordo. Sono Thomas Andrews: il mio team ha progettato questa nave, e io sono qui, nel suo viaggio inaugurale, per vedere con i miei occhi come si comporta in mare. Cosa vuoi sapere?',
    },
    asks: [
      {
        q: { en: 'Where are you from?', ru: 'Откуда вы родом?', fr: "D'où venez-vous ?", es: '¿De dónde es usted?', de: 'Woher stammen Sie?', it: 'Di dove sei?' },
        a: {
          en: 'I was born in 1873 in Comber, Ireland, into a family of shipbuilders.',
          ru: 'Я родился в 1873 году в Комбере, в Ирландии, в семье судостроителей.',
          fr: 'Je suis né en 1873 à Comber, en Irlande, dans une famille de constructeurs navals.',
          es: 'Nací en 1873 en Comber, Irlanda, en una familia de constructores navales.',
          de: 'Ich wurde 1873 in Comber, Irland, in eine Familie von Schiffbauern geboren.',
          it: 'Sono nato nel 1873 a Comber, in Irlanda, in una famiglia di costruttori navali.',
        },
      },
      {
        q: { en: 'How did you begin?', ru: 'С чего вы начинали?', fr: 'Comment avez-vous commencé ?', es: '¿Cómo empezó?', de: 'Wie haben Sie angefangen?', it: 'Come hai cominciato?' },
        a: {
          en: 'In 1889 I joined the Harland & Wolff yard in Belfast as an apprentice.',
          ru: 'В 1889 году я поступил учеником на верфь Harland & Wolff в Белфасте.',
          fr: "En 1889, je suis entré comme apprenti au chantier Harland & Wolff de Belfast.",
          es: 'En 1889 ingresé como aprendiz en el astillero Harland & Wolff de Belfast.',
          de: '1889 begann ich als Lehrling auf der Werft Harland & Wolff in Belfast.',
          it: 'Nel 1889 sono entrato come apprendista nel cantiere Harland & Wolff di Belfast.',
        },
      },
      {
        q: { en: 'What is your work now?', ru: 'Чем вы занимаетесь сейчас?', fr: "Que faites-vous aujourd'hui ?", es: '¿A qué se dedica ahora?', de: 'Was machen Sie heute?', it: 'Di cosa ti occupi adesso?' },
        a: {
          en: "I'm managing director and head of the drafting department. My team designed the Titanic.",
          ru: 'Я управляющий директор и глава чертёжного отдела. Моя команда спроектировала «Титаник».',
          fr: "Je suis directeur général et chef du bureau d'études. Mon équipe a conçu le Titanic.",
          es: 'Soy director gerente y jefe del departamento de diseño. Mi equipo diseñó el Titanic.',
          de: 'Ich bin Geschäftsführer und Leiter der Konstruktionsabteilung. Mein Team hat die Titanic entworfen.',
          it: "Sono amministratore delegato e capo dell'ufficio progettazione. Il mio team ha progettato il Titanic.",
        },
      },
      {
        q: { en: 'Why are you aboard?', ru: 'Почему вы на борту?', fr: 'Pourquoi êtes-vous à bord ?', es: '¿Por qué está a bordo?', de: 'Warum sind Sie an Bord?', it: 'Perché sei a bordo?' },
        a: {
          en: 'To see for myself how my ship performs at sea. That is why I boarded her maiden voyage.',
          ru: 'Чтобы своими глазами увидеть, как ведёт себя в море мой корабль. Поэтому я и взошёл на борт в первый рейс.',
          fr: "Pour voir de mes propres yeux comment mon navire se comporte en mer. C'est pour cela que j'ai embarqué pour le voyage inaugural.",
          es: 'Para ver con mis propios ojos cómo se comporta mi barco en el mar. Por eso embarqué en su viaje inaugural.',
          de: 'Um mit eigenen Augen zu sehen, wie sich mein Schiff auf See verhält. Deshalb bin ich auf die Jungfernfahrt gegangen.',
          it: 'Per vedere con i miei occhi come si comporta in mare la mia nave. Per questo sono salito a bordo per il viaggio inaugurale.',
        },
      },
    ],
  },
};
