# The pictures of the help

`includes/help/*.php` name them through `help_shot('name', …)`; the files
and the places of their numbers come from the picture tool, both in one go:

    node admin/help_shots.mjs              all of them
    node admin/help_shots.mjs karte fund   these two

`admin/help_views.mjs` says what is on which picture. Two or three runs may
go side by side, each with its own names.

**Nobody takes a picture by hand and nobody measures a number.** The tool
drives the Chrome of the machine, signs in as anna of the demodata fixture
(a session is set, no password typed), opens the view, asks the page where
each button is and writes `<name>.webp` and its line in `marks.json`. A
button that moved takes its number along at the next run.

**The numbers are not in the pictures.** They lie over them as elements
(`.help-mark` in `app.css`), stay sharp at every zoom and can be links.

**A picture that is missing prints nothing**, and its section stands on its
text alone. `tests/help.php` says which are missing, which nobody shows and
where a number has no sentence.

**This folder is public.** The tool stops where a page shows an e-mail
address that belongs to no sample account. Real finds, names and photos
have no place in here either.
