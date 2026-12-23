//! `GET /api/groups/{key}/history`: the sessions of one duplicated movement, on each of its
//! machines, read live from Hevy and never stored. Workout titles are not passed on.

use std::collections::BTreeMap;

use axum::Json;
use axum::extract::{Path, State};
use axum_extra::extract::SignedCookieJar;
use brand_engine::{
    BrandGroup, BrandMatch, LastTime, Session, SetupField, TopSet, group_by_brand, movement_history,
};
use futures_util::future::try_join_all;
use serde::Serialize;

use crate::AppState;
use crate::auth::session_user;
use crate::error::ApiError;
use crate::settings;
use crate::tokens::access_token;

#[derive(Debug, Serialize)]
pub struct GroupHistory {
    pub key: String,
    pub base: String,
    /// Picture of the built-in Hevy exercise, if there is one.
    pub thumbnail_url: Option<String>,
    /// The copies first, in title order, then the built-in Hevy exercise if there is one.
    pub machines: Vec<Machine>,
    /// Oldest first.
    pub sessions: Vec<Session>,
    /// Colour slot of each brand, by brand id.
    pub colors: BTreeMap<String, u8>,
    /// How each machine is set up, by template id: only those the user filled in.
    pub setups: BTreeMap<String, Vec<SetupField>>,
}

#[derive(Debug, Serialize)]
pub struct Machine {
    pub template_id: String,
    pub title: String,
    pub brand: Option<BrandMatch>,
    /// The built-in Hevy exercise rather than a custom copy.
    pub built_in: bool,
    pub sessions: usize,
    pub last: Option<LastTime>,
    pub best: Option<TopSet>,
}

pub async fn history(
    State(state): State<AppState>,
    jar: SignedCookieJar,
    Path(key): Path<String>,
) -> Result<Json<GroupHistory>, ApiError> {
    let user_id = session_user(&jar)?;
    let token = access_token(&state, &user_id).await?;
    let (templates, mut stored) = tokio::try_join!(
        async { Ok::<_, ApiError>(state.hevy.templates(&token).await?) },
        settings::load(&state, &user_id),
    )?;
    let catalog = stored.settings.catalog(&state.catalog);
    let group = group_by_brand(&templates, &catalog, &stored.settings.choices)
        .into_iter()
        .find(|group| group.key == key)
        .ok_or(ApiError::NotFound("no such duplicated movement"))?;

    let machines = machines_of(&group);
    let histories = try_join_all(machines.iter().map(|(id, ..)| {
        let token = &token;
        let hevy = &state.hevy;
        async move { Ok::<_, ApiError>((id.clone(), hevy.exercise_history(token, id).await?)) }
    }))
    .await?;
    let mut history = movement_history(&histories);
    for session in &mut history.sessions {
        if let Some(sides) = stored.settings.sides.get(&session.sides_key()) {
            session.mark_sides(sides);
        }
    }
    let met: Vec<(String, String)> = machines
        .iter()
        .filter_map(|(_, _, brand, _)| brand.as_ref())
        .map(|b| (b.brand_id.clone(), b.brand_name.clone()))
        .collect();
    settings::welcome(&state, &user_id, &mut stored, &met).await?;

    let setups = machines
        .iter()
        .filter_map(|(id, ..)| Some((id.clone(), stored.settings.setups.get(id)?.clone())))
        .collect();
    let machines = machines
        .into_iter()
        .zip(history.machines)
        .map(|((template_id, title, brand, built_in), summary)| Machine {
            template_id,
            title,
            brand,
            built_in,
            sessions: summary.sessions,
            last: summary.last,
            best: summary.best,
        })
        .collect();
    Ok(Json(GroupHistory {
        thumbnail_url: group.standard.and_then(|s| s.thumbnail_url),
        key: group.key,
        base: group.base,
        machines,
        sessions: history.sessions,
        colors: stored.settings.colors(),
        setups,
    }))
}

/// Template id, title, brand and whether it is built in, for each exercise of the group.
fn machines_of(group: &BrandGroup) -> Vec<(String, String, Option<BrandMatch>, bool)> {
    let copies = group.variants.iter().map(|v| {
        (
            v.template_id.clone(),
            v.title.clone(),
            v.brand.clone(),
            false,
        )
    });
    let built_in = group
        .standard
        .iter()
        .map(|s| (s.template_id.clone(), s.title.clone(), None, true));
    copies.chain(built_in).collect()
}
