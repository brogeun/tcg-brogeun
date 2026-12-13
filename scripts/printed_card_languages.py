"""Reviewed printed-language exceptions in multilingual Japanese-market sets."""

# Konami's YAS3 pack inventory assigns both JP numbers to the same Japanese
# card image. These exact product photos show the printed title and code.
YAS3_PRINTINGS = {
    'YAS3-JP004': ('zh-Hant', '藍眼白龍', '931729',
                   'https://cdn.snkrdunk.com/upload_bg_removed/691c8944-9b55-430d-8652-d32186e688e9.webp?size=m'),
    'YAS3-JP005': ('en', 'Blue-Eyes White Dragon', '931730',
                   'https://cdn.snkrdunk.com/upload_bg_removed/d85d85a2-09ac-4324-851b-d69bf8e1de2b.webp?size=m'),
}


def apply_printed_language(card):
    if card.get('game') != 'yugioh':
        return
    number = card.get('fullCardNumber')
    if number not in YAS3_PRINTINGS:
        return
    lang, title, product_id, photo = YAS3_PRINTINGS[number]
    if card.get('catalogSource') == 'OFFICIAL':
        if (card.get('officialProductId') != '1000009613000'
                or card.get('officialCardId') != 'KONAMI:1000009613000:4007:1:R4:N' + number):
            return
    elif card.get('catalogSource') != 'SNKRDUNK' or str(card.get('id')) != product_id:
        return
    card.update(printedLanguage=lang, printedName=title, image=photo,
                printingPhotoSource='https://snkrdunk.com/apparels/' + product_id)
